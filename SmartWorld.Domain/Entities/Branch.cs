using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Branch : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public bool IsHeadquarters { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<AdminProfile> Admins { get; set; } = [];
    public ICollection<Teacher> Teachers { get; set; } = [];
    public ICollection<Student> Students { get; set; } = [];
    public ICollection<Course> Courses { get; set; } = [];
    public ICollection<Group> Groups { get; set; } = [];
    public ICollection<Payment> Payments { get; set; } = [];
    public ICollection<Expense> Expenses { get; set; } = [];
}
