using Learning.Domain.Common;

namespace Learning.Domain.Entities;

public class Group : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public Guid CourseId { get; set; }
    public Guid? BranchId { get; set; }
    public string? LevelName { get; set; }
    public int MaxCapacity { get; set; } = 20;
    public DateOnly StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsActive { get; set; } = true;
    /// <summary>History from the removed teacher role; not used any more, empty for new groups.</summary>
    public Guid? TeacherId { get; set; }

    public Course Course { get; set; } = null!;
    public Teacher? Teacher { get; set; }
    public Branch? Branch { get; set; }
    public ICollection<GroupStudent> GroupStudents { get; set; } = [];
    public ICollection<Schedule> Schedules { get; set; } = [];
    public ICollection<Attendance> AttendanceRecords { get; set; } = [];
    public ICollection<Homework> Homeworks { get; set; } = [];
    public ICollection<Exam> Exams { get; set; } = [];
    public ICollection<Payment> Payments { get; set; } = [];
}
