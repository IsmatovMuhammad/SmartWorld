using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartWorld.Application.Common;
using SmartWorld.Application.DTOs.Auth;
using SmartWorld.Application.Interfaces;
using ValidationException = SmartWorld.Domain.Exceptions.ValidationException;

namespace SmartWorld.WebAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IValidator<RegisterStudentRequest> _registerValidator;
    private readonly IValidator<LoginRequest> _loginValidator;
    private readonly IValidator<ChangePasswordRequest> _changePasswordValidator;
    private readonly IValidator<ResetPasswordRequest> _resetPasswordValidator;

    public AuthController(
        IAuthService authService,
        IValidator<RegisterStudentRequest> registerValidator,
        IValidator<LoginRequest> loginValidator,
        IValidator<ChangePasswordRequest> changePasswordValidator,
        IValidator<ResetPasswordRequest> resetPasswordValidator)
    {
        _authService = authService;
        _registerValidator = registerValidator;
        _loginValidator = loginValidator;
        _changePasswordValidator = changePasswordValidator;
        _resetPasswordValidator = resetPasswordValidator;
    }

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Register(
        [FromBody] RegisterStudentRequest request,
        CancellationToken cancellationToken)
    {
        await ValidateAsync(_registerValidator, request, cancellationToken);
        var result = await _authService.RegisterStudentAsync(request, GetIpAddress(), cancellationToken);
        return StatusCode(StatusCodes.Status201Created,
            ApiResponse<AuthResponse>.Created(result, "SmartWorld student account registered successfully."));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        await ValidateAsync(_loginValidator, request, cancellationToken);
        var result = await _authService.LoginAsync(request, GetIpAddress(), cancellationToken);
        return Ok(ApiResponse<AuthResponse>.Ok(result, "Signed in to SmartWorld successfully."));
    }

    [HttpGet("providers")]
    [AllowAnonymous]
    public ActionResult<ApiResponse<AuthProvidersResponse>> Providers() =>
        Ok(ApiResponse<AuthProvidersResponse>.Ok(_authService.GetAuthProviders()));

    [HttpPost("google")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Google(
        [FromBody] GoogleLoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.GoogleLoginAsync(request, GetIpAddress(), cancellationToken);
        return Ok(ApiResponse<AuthResponse>.Ok(result, "Signed in to SmartWorld with Google."));
    }

    [HttpPost("refresh-token")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> RefreshToken(
        [FromBody] RefreshTokenRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.RefreshTokenAsync(request, GetIpAddress(), cancellationToken);
        return Ok(ApiResponse<AuthResponse>.Ok(result, "Token refreshed successfully."));
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<object>>> Logout(
        [FromBody] RefreshTokenRequest? request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        await _authService.LogoutAsync(userId, request?.RefreshToken, cancellationToken);
        return Ok(ApiResponse<object>.Ok(new { loggedOut = true }, "Logged out from SmartWorld."));
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<UserProfileResponse>>> GetMe(CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        var profile = await _authService.GetProfileAsync(userId, cancellationToken);
        return Ok(ApiResponse<UserProfileResponse>.Ok(profile));
    }

    [HttpPut("me")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<UserProfileResponse>>> UpdateMe(
        [FromBody] UpdateProfileRequest request,
        CancellationToken cancellationToken)
    {
        var userId = GetCurrentUserId();
        var profile = await _authService.UpdateProfileAsync(userId, request, cancellationToken);
        return Ok(ApiResponse<UserProfileResponse>.Ok(profile, "Profile updated successfully."));
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<object>>> ChangePassword(
        [FromBody] ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        await ValidateAsync(_changePasswordValidator, request, cancellationToken);
        var userId = GetCurrentUserId();
        await _authService.ChangePasswordAsync(userId, request, cancellationToken);
        return Ok(ApiResponse<object>.Ok(new { changed = true }, "Password changed successfully."));
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<object>>> ForgotPassword(
        [FromBody] ForgotPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var message = await _authService.ForgotPasswordAsync(request, cancellationToken);
        return Ok(ApiResponse<object>.Ok(new { sent = true }, message));
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<object>>> ResetPassword(
        [FromBody] ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        await ValidateAsync(_resetPasswordValidator, request, cancellationToken);
        await _authService.ResetPasswordAsync(request, cancellationToken);
        return Ok(ApiResponse<object>.Ok(new { reset = true }, "Password reset successfully."));
    }

    private Guid GetCurrentUserId()
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? throw new UnauthorizedAccessException("User identity claim is missing.");

        return Guid.Parse(claim);
    }

    private string? GetIpAddress() =>
        HttpContext.Connection.RemoteIpAddress?.ToString();

    private static async Task ValidateAsync<T>(IValidator<T> validator, T instance, CancellationToken cancellationToken)
    {
        var result = await validator.ValidateAsync(instance, cancellationToken);
        if (!result.IsValid)
        {
            var errors = result.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());

            // Translate the first failure into a stable error code the client can localize.
            var first = result.Errors[0];
            var args = new Dictionary<string, string> { ["field"] = first.PropertyName };
            var code = first.ErrorCode switch
            {
                "NotEmptyValidator" => "required",
                "EmailValidator" => "invalid_email",
                "MinimumLengthValidator" => "too_short",
                "MaximumLengthValidator" => "too_long",
                "RegularExpressionValidator" => "password_weak",
                _ => "validation"
            };
            if (first.FormattedMessagePlaceholderValues?.TryGetValue("MinLength", out var min) == true) args["min"] = min?.ToString() ?? "";
            if (first.FormattedMessagePlaceholderValues?.TryGetValue("MaxLength", out var max) == true) args["max"] = max?.ToString() ?? "";
            throw new ValidationException(errors, code, args);
        }
    }
}
