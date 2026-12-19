using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Teacher : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid? BranchId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ProfileImageUrl { get; set; }
    public string? Specialization { get; set; }
    public string? Bio { get; set; }
    public bool CanCreateStudents { get; set; }
    public bool IsActive { get; set; } = true;

    public Branch? Branch { get; set; }
    public ICollection<Group> Groups { get; set; } = [];
    public ICollection<Attendance> AttendanceRecords { get; set; } = [];
    public ICollection<Homework> Homeworks { get; set; } = [];
    public ICollection<Exam> Exams { get; set; } = [];
    public ICollection<Exercise> Exercises { get; set; } = [];
}
