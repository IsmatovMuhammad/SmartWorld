using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class AdminProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid? BranchId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
    public bool CanManageFinances { get; set; }
    public bool CanManageExpenses { get; set; }
    public bool IsActive { get; set; } = true;

    public Branch? Branch { get; set; }
}
