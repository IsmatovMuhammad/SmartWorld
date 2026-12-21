using SmartWorld.Domain.Enums;

namespace SmartWorld.Application.DTOs.Auth;

/// <summary>Sign-in with the ID token ("credential") that Google Identity Services gives the browser.</summary>
public class GoogleLoginRequest
{
    public string Credential { get; set; } = string.Empty;

    /// <summary>Used only when the Google account is new and a student account is created for it.</summary>
    public LanguagePreference LanguagePreference { get; set; } = LanguagePreference.En;
}

/// <summary>Public sign-in settings the login page needs; nothing secret.</summary>
public class AuthProvidersResponse
{
    public string? GoogleClientId { get; set; }
}
