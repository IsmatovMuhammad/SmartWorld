using SmartWorld.Domain.Enums;

namespace SmartWorld.Application.DTOs.Auth;

public class UserProfileResponse
{
    public Guid UserId { get; set; }
    public Guid? ProfileEntityId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullName => $"{FirstName} {LastName}".Trim();
    public string Role { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
    public LanguagePreference LanguagePreference { get; set; }
    public Guid? BranchId { get; set; }
    public string? BranchName { get; set; }
    public bool IsActive { get; set; }
    public int? TotalCoins { get; set; }
    public int? CurrentStreak { get; set; }
    public DateTime CreatedAt { get; set; }
}
