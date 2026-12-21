using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using SmartWorld.Domain.Exceptions;

namespace SmartWorld.Infrastructure.Authentication;

public class GoogleAuthOptions
{
    public const string SectionName = "Authentication:Google";

    /// <summary>OAuth 2.0 Web client ID from Google Cloud Console. Empty = Google sign-in is off.</summary>
    public string ClientId { get; set; } = string.Empty;
}

public sealed record GoogleIdentity(string Subject, string Email, string FirstName, string LastName, string? Picture);

/// <summary>
/// Checks a Google ID token: signature against Google's published keys, issuer, audience (our client ID),
/// lifetime and a verified e-mail. Google's keys are cached and refreshed by the configuration manager.
/// </summary>
public class GoogleTokenValidator
{
    private static readonly string[] Issuers = ["https://accounts.google.com", "accounts.google.com"];

    private readonly GoogleAuthOptions _options;
    private readonly ConfigurationManager<OpenIdConnectConfiguration> _configurationManager;
    private readonly JsonWebTokenHandler _handler = new();

    public GoogleTokenValidator(IOptions<GoogleAuthOptions> options)
    {
        _options = options.Value;
        _configurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(
            "https://accounts.google.com/.well-known/openid-configuration",
            new OpenIdConnectConfigurationRetriever(),
            new HttpDocumentRetriever { RequireHttps = true });
    }

    public string? ClientId => string.IsNullOrWhiteSpace(_options.ClientId) ? null : _options.ClientId.Trim();

    public async Task<GoogleIdentity> ValidateAsync(string credential, CancellationToken cancellationToken)
    {
        var clientId = ClientId
            ?? throw new DomainException("Google sign-in is not configured on the server.", "google_not_configured");

        if (string.IsNullOrWhiteSpace(credential))
        {
            throw new DomainException("Google sign-in failed.", "google_invalid");
        }

        var config = await _configurationManager.GetConfigurationAsync(cancellationToken);
        var parameters = new TokenValidationParameters
        {
            ValidIssuers = Issuers,
            ValidAudience = clientId,
            IssuerSigningKeys = config.SigningKeys,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(2),
        };

        var result = await _handler.ValidateTokenAsync(credential, parameters);
        if (!result.IsValid && result.Exception is SecurityTokenSignatureKeyNotFoundException)
        {
            // Google rotated its keys: refresh once and try again.
            _configurationManager.RequestRefresh();
            config = await _configurationManager.GetConfigurationAsync(cancellationToken);
            parameters.IssuerSigningKeys = config.SigningKeys;
            result = await _handler.ValidateTokenAsync(credential, parameters);
        }

        if (!result.IsValid)
        {
            throw new DomainException("Google sign-in failed.", "google_invalid");
        }

        string? Claim(string type) => result.ClaimsIdentity.FindFirst(type)?.Value;

        var email = Claim("email");
        var emailVerified = string.Equals(Claim("email_verified"), "true", StringComparison.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(email) || !emailVerified)
        {
            throw new DomainException("This Google account has no verified e-mail.", "google_email_unverified");
        }

        var firstName = Claim("given_name");
        var lastName = Claim("family_name");
        if (string.IsNullOrWhiteSpace(firstName))
        {
            firstName = Claim("name") ?? email.Split('@')[0];
        }

        return new GoogleIdentity(
            Claim("sub") ?? string.Empty,
            email.Trim().ToLowerInvariant(),
            firstName.Trim(),
            (lastName ?? string.Empty).Trim(),
            Claim("picture"));
    }
}
