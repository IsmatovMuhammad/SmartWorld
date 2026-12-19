using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Group : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public Guid CourseId { get; set; }
    public Guid TeacherId { get; set; }
    public Guid? BranchId { get; set; }
    public string? LevelName { get; set; }
    public int MaxCapacity { get; set; } = 20;
    public DateOnly StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool IsActive { get; set; } = true;

    public Course Course { get; set; } = null!;
    public Teacher Teacher { get; set; } = null!;
    public Branch? Branch { get; set; }
    public ICollection<GroupStudent> GroupStudents { get; set; } = [];
    public ICollection<Schedule> Schedules { get; set; } = [];
    public ICollection<Attendance> AttendanceRecords { get; set; } = [];
    public ICollection<Homework> Homeworks { get; set; } = [];
    public ICollection<Exam> Exams { get; set; } = [];
    public ICollection<Payment> Payments { get; set; } = [];
}
