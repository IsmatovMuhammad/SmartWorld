using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Course : BaseEntity
{
    public const string DefaultColor = "#4F46E5";
    public const int DefaultLevelCount = 10;

    public string Title { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string LevelTag { get; set; } = "A1";
    public decimal Price { get; set; }
    public int DurationMonths { get; set; } = 3;
    public string? ThumbnailUrl { get; set; }
    /// <summary>Course color as #RRGGBB, used for badges, cards and progress bars.</summary>
    public string Color { get; set; } = DefaultColor;
    public bool IsPublished { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public Guid? BranchId { get; set; }

    public Branch? Branch { get; set; }
    public ICollection<Lesson> Lessons { get; set; } = [];
    public ICollection<CourseLevel> Levels { get; set; } = [];
    public ICollection<Group> Groups { get; set; } = [];
    public ICollection<StudentCourseEnrollment> Enrollments { get; set; } = [];
    public ICollection<Exam> Exams { get; set; } = [];
    public ICollection<Payment> Payments { get; set; } = [];
    public ICollection<Certificate> Certificates { get; set; } = [];
}
