using Microsoft.AspNetCore.Identity;
using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Learning.Application.DTOs.Auth;
using Learning.Application.Interfaces;
using Learning.Domain.Common;
using Learning.Domain.Entities;
using Learning.Domain.Exceptions;
using Learning.Infrastructure.Data;
using Learning.Infrastructure.Identity;

using static Learning.Infrastructure.Services.ServiceHelpers;

namespace Learning.Infrastructure.Authentication;

public class AuthService : IAuthService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly AppDbContext _dbContext;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly ITokenService _tokenService;
    private readonly JwtOptions _jwtOptions;
    private readonly ILogger<AuthService> _logger;
    private readonly IEmailSender _emailSender;
    private readonly IConfiguration _configuration;
    private readonly GoogleTokenValidator _googleTokenValidator;

    public AuthService(
        UserManager<ApplicationUser> userManager,
        AppDbContext dbContext,
        IRefreshTokenRepository refreshTokenRepository,
        ITokenService tokenService,
        IOptions<JwtOptions> jwtOptions,
        ILogger<AuthService> logger,
        IEmailSender emailSender,
        IConfiguration configuration,
        GoogleTokenValidator googleTokenValidator)
    {
        _googleTokenValidator = googleTokenValidator;
        _emailSender = emailSender;
        _configuration = configuration;
        _userManager = userManager;
        _dbContext = dbContext;
        _refreshTokenRepository = refreshTokenRepository;
        _tokenService = tokenService;
        _jwtOptions = jwtOptions.Value;
        _logger = logger;
    }

    public async Task<AuthResponse> RegisterStudentAsync(
        RegisterStudentRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var existingUser = await _userManager.FindByEmailAsync(normalizedEmail);
        if (existingUser is not null)
        {
            throw new ConflictException($"An account with email '{request.Email}' already exists.", "email_exists", new Dictionary<string, string> { ["email"] = normalizedEmail });
        }

        Guid? branchId = request.BranchId;
        if (branchId.HasValue)
        {
            var branchExists = await _dbContext.Branches
                .AnyAsync(b => b.Id == branchId.Value && b.IsActive, cancellationToken);
            if (!branchExists)
            {
                throw new NotFoundException("Branch", branchId.Value);
            }
        }
        else
        {
            branchId = await DefaultBranchIdAsync(_dbContext, cancellationToken);
        }

        await using var transaction = await _dbContext.Database.BeginTransactionAsync(cancellationToken);

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = normalizedEmail,
            Email = normalizedEmail,
            EmailConfirmed = true,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            PhoneNumber = Learning.Infrastructure.Services.ServiceHelpers.Phone(request.PhoneNumber),
            BranchId = branchId,
            LanguagePreference = request.LanguagePreference,
            IsActive = true
        };

        var createResult = await _userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            var errors = createResult.Errors
                .GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray());
            throw new ValidationException(errors, "identity." + errors.Keys.First());
        }

        var roleResult = await _userManager.AddToRoleAsync(user, Roles.Student);
        if (!roleResult.Succeeded)
        {
            throw new DomainException("Failed to assign Student role to the new account.", "registration_failed");
        }

        var student = new Student
        {
            UserId = user.Id,
            BranchId = branchId,
            FirstName = user.FirstName,
            LastName = user.LastName,
            PhoneNumber = user.PhoneNumber,
            DateOfBirth = request.DateOfBirth,
            IsActive = true
        };

        await _dbContext.Students.AddAsync(student, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        var authResponse = await IssueTokensAsync(user, Roles.Student, ipAddress, cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        _logger.LogInformation("New Learning student registered: {Email}", user.Email);
        return authResponse;
    }

    public async Task<AuthResponse> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (user is null || user.IsDeleted)
        {
            throw new DomainException("Invalid email or password.", "invalid_credentials");
        }

        var validPassword = await _userManager.CheckPasswordAsync(user, request.Password);
        if (!validPassword)
        {
            throw new DomainException("Invalid email or password.", "invalid_credentials");
        }

        // Only after the password: a stranger must not learn that the account exists.
        if (!user.IsActive)
        {
            throw new ForbiddenException("Your Learning account is currently deactivated. Please contact an administrator.", "account_deactivated");
        }

        var primaryRole = await CurrentRoleAsync(user);

        return await IssueTokensAsync(user, primaryRole, ipAddress, cancellationToken);
    }

    public AuthProvidersResponse GetAuthProviders() =>
        new() { GoogleClientId = _googleTokenValidator.ClientId };

    public async Task<AuthResponse> GoogleLoginAsync(
        GoogleLoginRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        var google = await _googleTokenValidator.ValidateAsync(request.Credential, cancellationToken);

        // Google has verified that this person owns the e-mail, so an existing account with it (any role) signs in.
        var user = await _userManager.FindByEmailAsync(google.Email);
        if (user is not null)
        {
            if (user.IsDeleted)
            {
                throw new DomainException("Invalid email or password.", "invalid_credentials");
            }
            if (!user.IsActive)
            {
                throw new ForbiddenException("Your Learning account is currently deactivated. Please contact an administrator.", "account_deactivated");
            }

            var role = await CurrentRoleAsync(user);
            _logger.LogInformation("Google sign-in for {Email}.", user.Email);
            return await IssueTokensAsync(user, role, ipAddress, cancellationToken);
        }

        // New person: create a student account without a password (they can set one later with "Forgot password").
        var branchId = await DefaultBranchIdAsync(_dbContext, cancellationToken);

        await using var transaction = await _dbContext.Database.BeginTransactionAsync(cancellationToken);

        user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = google.Email,
            Email = google.Email,
            EmailConfirmed = true,
            FirstName = google.FirstName,
            LastName = google.LastName,
            ProfileImageUrl = google.Picture,
            BranchId = branchId,
            LanguagePreference = request.LanguagePreference,
            IsActive = true
        };

        var createResult = await _userManager.CreateAsync(user);
        if (!createResult.Succeeded)
        {
            var errors = createResult.Errors
                .GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray());
            throw new ValidationException(errors, "identity." + errors.Keys.First());
        }

        var roleResult = await _userManager.AddToRoleAsync(user, Roles.Student);
        if (!roleResult.Succeeded)
        {
            throw new DomainException("Failed to assign Student role to the new account.", "registration_failed");
        }

        await _userManager.AddLoginAsync(user, new UserLoginInfo("Google", google.Subject, "Google"));

        await _dbContext.Students.AddAsync(new Student
        {
            UserId = user.Id,
            BranchId = branchId,
            FirstName = user.FirstName,
            LastName = user.LastName,
            ProfileImageUrl = user.ProfileImageUrl,
            IsActive = true
        }, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        var authResponse = await IssueTokensAsync(user, Roles.Student, ipAddress, cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        _logger.LogInformation("New Learning student registered with Google: {Email}", user.Email);
        return authResponse;
    }

    public async Task<AuthResponse> RefreshTokenAsync(
        RefreshTokenRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        var existingToken = await _refreshTokenRepository.GetByTokenAsync(request.RefreshToken, cancellationToken);
        if (existingToken is null)
        {
            throw new DomainException("Invalid refresh token.", "session_invalid");
        }

        if (existingToken.IsRevoked && !await WasJustReplacedAsync(existingToken, cancellationToken))
        {
            // A replaced token that comes back later may be stolen: close every session of this user. A token closed
            // by signing out or by a new password only fails; an old device must not sign the others out.
            var activeTokens = existingToken.ReplacedByToken is null
                ? []
                : await _refreshTokenRepository.GetActiveByUserIdAsync(existingToken.UserId, cancellationToken);
            foreach (var active in activeTokens)
            {
                active.RevokedAt = DateTime.UtcNow;
            }
            await _refreshTokenRepository.SaveChangesAsync(cancellationToken);
            throw new ForbiddenException("Refresh token has already been revoked. Please sign in again.", "session_revoked");
        }

        if (existingToken.IsExpired)
        {
            throw new DomainException("Refresh token has expired. Please sign in again.", "session_expired");
        }

        var user = await _userManager.FindByIdAsync(existingToken.UserId.ToString());
        if (user is null || user.IsDeleted || !user.IsActive)
        {
            throw new ForbiddenException("Account is unavailable.", "account_unavailable");
        }

        var primaryRole = await CurrentRoleAsync(user);

        var newRefreshTokenValue = _tokenService.GenerateRefreshToken();
        existingToken.RevokedAt ??= DateTime.UtcNow;
        existingToken.ReplacedByToken ??= newRefreshTokenValue;

        var newRefreshToken = new RefreshToken
        {
            UserId = user.Id,
            Token = newRefreshTokenValue,
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtOptions.RefreshTokenDays),
            CreatedByIp = ipAddress
        };

        await _refreshTokenRepository.AddAsync(newRefreshToken, cancellationToken);
        await _refreshTokenRepository.SaveChangesAsync(cancellationToken);

        var (accessToken, expiresAt) = _tokenService.GenerateAccessToken(
            user.Id,
            user.Email ?? string.Empty,
            $"{user.FirstName} {user.LastName}".Trim(),
            primaryRole,
            user.BranchId);

        var profile = await BuildUserProfileAsync(user, primaryRole, cancellationToken);

        return new AuthResponse
        {
            AccessToken = accessToken,
            RefreshToken = newRefreshTokenValue,
            AccessTokenExpiresAt = expiresAt,
            User = profile
        };
    }

    /// <summary>
    /// Two open tabs share one refresh token and can both send it at the same moment. The slower tab is not a thief:
    /// for half a minute the replaced token still works, as long as the session it was replaced by is open.
    /// </summary>
    private async Task<bool> WasJustReplacedAsync(RefreshToken token, CancellationToken cancellationToken)
    {
        if (token.ReplacedByToken is null || token.RevokedAt < DateTime.UtcNow.AddSeconds(-30)) return false;
        var replacement = await _refreshTokenRepository.GetByTokenAsync(token.ReplacedByToken, cancellationToken);
        return replacement is { IsActive: true };
    }

    public async Task LogoutAsync(Guid userId, string? refreshToken = null, CancellationToken cancellationToken = default)
    {
        if (!string.IsNullOrWhiteSpace(refreshToken))
        {
            var token = await _refreshTokenRepository.GetByTokenAsync(refreshToken, cancellationToken);
            if (token is not null && token.UserId == userId && !token.IsRevoked)
            {
                token.RevokedAt = DateTime.UtcNow;
                await _refreshTokenRepository.SaveChangesAsync(cancellationToken);
            }
            return;
        }

        var activeTokens = await _refreshTokenRepository.GetActiveByUserIdAsync(userId, cancellationToken);
        foreach (var token in activeTokens)
        {
            token.RevokedAt = DateTime.UtcNow;
        }
        await _refreshTokenRepository.SaveChangesAsync(cancellationToken);
    }

    public async Task<UserProfileResponse> GetProfileAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("User", userId);

        var primaryRole = await CurrentRoleAsync(user);

        return await BuildUserProfileAsync(user, primaryRole, cancellationToken);
    }

    public async Task<UserProfileResponse> UpdateProfileAsync(
        Guid userId,
        UpdateProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("User", userId);

        user.FirstName = Required(request.FirstName, "FirstName", 100);
        user.LastName = Required(request.LastName, "LastName", 100);
        user.PhoneNumber = Learning.Infrastructure.Services.ServiceHelpers.Phone(request.PhoneNumber);
        user.ProfileImageUrl = Optional(request.ProfileImageUrl, 500);
        user.LanguagePreference = request.LanguagePreference;
        user.UpdatedAt = DateTime.UtcNow;

        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            throw new DomainException("Failed to update user profile.", "profile_update_failed");
        }

        var primaryRole = await CurrentRoleAsync(user);

        if (primaryRole == Roles.Student)
        {
            var student = await _dbContext.Students.FirstOrDefaultAsync(s => s.UserId == user.Id, cancellationToken);
            if (student is not null)
            {
                student.FirstName = user.FirstName;
                student.LastName = user.LastName;
                student.PhoneNumber = user.PhoneNumber;
                student.ProfileImageUrl = user.ProfileImageUrl;
            }
        }
        else if (primaryRole == Roles.Admin)
        {
            var admin = await _dbContext.AdminProfiles.FirstOrDefaultAsync(a => a.UserId == user.Id, cancellationToken);
            if (admin is not null)
            {
                admin.FirstName = user.FirstName;
                admin.LastName = user.LastName;
                admin.PhoneNumber = user.PhoneNumber;
                admin.ProfileImageUrl = user.ProfileImageUrl;
            }
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        return await BuildUserProfileAsync(user, primaryRole, cancellationToken);
    }

    public async Task ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new NotFoundException("User", userId);

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            var errors = result.Errors
                .GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray());
            throw new ValidationException(errors, "identity." + errors.Keys.First());
        }

        // The old password may be known to someone else, so the other devices have to sign in again.
        await CloseSessionsAsync(_dbContext, user.Id, request.RefreshToken, cancellationToken);
    }

    public async Task<string> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (user is null || user.IsDeleted || !user.IsActive)
        {
            // Avoid user enumeration
            return "If an account with that email exists, password reset instructions have been generated.";
        }

        var resetToken = await _userManager.GeneratePasswordResetTokenAsync(user);
        _logger.LogInformation("Password reset requested for {Email}.", user.Email);

        var frontendUrl = (_configuration["App:FrontendUrl"] ?? "https://localhost:5173").TrimEnd('/');
        var link = $"{frontendUrl}/reset-password?email={Uri.EscapeDataString(user.Email ?? string.Empty)}&token={Uri.EscapeDataString(resetToken)}";
        var name = WebUtility.HtmlEncode(user.FirstName);
        var body = $"<p>Hello {name},</p><p>To choose a new Learning password, open this link:</p>" +
                   $"<p><a href=\"{WebUtility.HtmlEncode(link)}\">{WebUtility.HtmlEncode(link)}</a></p>" +
                   "<p>If you did not ask for this, ignore this e-mail.</p>";
        try
        {
            await _emailSender.SendAsync(user.Email!, "Learning — password reset", body, cancellationToken);
        }
        catch (Exception ex)
        {
            // The answer stays the same so the endpoint cannot be used to find out which e-mails exist.
            _logger.LogError(ex, "Could not send the password reset e-mail to {Email}.", user.Email);
        }
        return "If an account with that email exists, password reset instructions have been generated.";
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim())
            ?? throw new DomainException("Invalid password reset request.", "reset_invalid");

        var result = await _userManager.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (!result.Succeeded)
        {
            var errors = result.Errors
                .GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray());
            throw new ValidationException(errors, "identity." + errors.Keys.First());
        }

        await CloseSessionsAsync(_dbContext, user.Id, exceptToken: null, cancellationToken);
    }

    /// <summary>
    /// The account's role. An account without a current role (for example one of a role that was removed)
    /// cannot sign in; it is never treated as a student.
    /// </summary>
    private async Task<string> CurrentRoleAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        return Roles.All.FirstOrDefault(roles.Contains)
            ?? throw new ForbiddenException("This type of account is no longer supported. Please contact an administrator.", "role_not_supported");
    }

    private async Task<AuthResponse> IssueTokensAsync(
        ApplicationUser user,
        string primaryRole,
        string? ipAddress,
        CancellationToken cancellationToken)
    {
        var (accessToken, expiresAt) = _tokenService.GenerateAccessToken(
            user.Id,
            user.Email ?? string.Empty,
            $"{user.FirstName} {user.LastName}".Trim(),
            primaryRole,
            user.BranchId);

        var refreshTokenValue = _tokenService.GenerateRefreshToken();
        var refreshToken = new RefreshToken
        {
            UserId = user.Id,
            Token = refreshTokenValue,
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtOptions.RefreshTokenDays),
            CreatedByIp = ipAddress
        };

        await _refreshTokenRepository.AddAsync(refreshToken, cancellationToken);
        await _refreshTokenRepository.SaveChangesAsync(cancellationToken);

        var profile = await BuildUserProfileAsync(user, primaryRole, cancellationToken);

        return new AuthResponse
        {
            AccessToken = accessToken,
            RefreshToken = refreshTokenValue,
            AccessTokenExpiresAt = expiresAt,
            User = profile
        };
    }

    private async Task<UserProfileResponse> BuildUserProfileAsync(
        ApplicationUser user,
        string role,
        CancellationToken cancellationToken)
    {
        string? branchName = null;
        if (user.BranchId.HasValue)
        {
            branchName = await _dbContext.Branches
                .Where(b => b.Id == user.BranchId.Value)
                .Select(b => b.Name)
                .FirstOrDefaultAsync(cancellationToken);
        }

        Guid? profileEntityId = null;
        int? currentStreak = null;

        if (role == Roles.Student)
        {
            var student = await _dbContext.Students
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.UserId == user.Id, cancellationToken);
            if (student is not null)
            {
                profileEntityId = student.Id;
                currentStreak = Learning.Infrastructure.Services.ServiceHelpers.EffectiveStreak(student.CurrentStreak, student.LastActivityDate);
            }
        }
        else if (role == Roles.Admin)
        {
            profileEntityId = await _dbContext.AdminProfiles
                .Where(a => a.UserId == user.Id)
                .Select(a => (Guid?)a.Id)
                .FirstOrDefaultAsync(cancellationToken);
        }

        return new UserProfileResponse
        {
            UserId = user.Id,
            ProfileEntityId = profileEntityId,
            Email = user.Email ?? string.Empty,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Role = role,
            PhoneNumber = user.PhoneNumber,
            ProfileImageUrl = user.ProfileImageUrl,
            LanguagePreference = user.LanguagePreference,
            BranchId = user.BranchId,
            BranchName = branchName,
            IsActive = user.IsActive,
            CurrentStreak = currentStreak,
            CreatedAt = user.CreatedAt
        };
    }
}
