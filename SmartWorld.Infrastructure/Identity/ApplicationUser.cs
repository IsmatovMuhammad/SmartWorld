using Microsoft.AspNetCore.Identity;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Infrastructure.Identity;

/// <summary>
/// ASP.NET Core Identity user account for SmartWorld, separated from educational Student/Teacher profiles.
/// </summary>
public class ApplicationUser : IdentityUser<Guid>
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? ProfileImageUrl { get; set; }
    public LanguagePreference LanguagePreference { get; set; } = LanguagePreference.En;
    public Guid? BranchId { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }
}
