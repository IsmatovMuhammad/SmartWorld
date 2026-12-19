using SmartWorld.Domain.Enums;

namespace SmartWorld.Application.DTOs.Auth;

public class UpdateProfileRequest
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
    public LanguagePreference LanguagePreference { get; set; } = LanguagePreference.En;
}
