using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class StudentCourseEnrollment : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid CourseId { get; set; }
    public DateTime EnrolledAt { get; set; } = DateTime.UtcNow;
    public decimal AgreedPrice { get; set; }
    public decimal DiscountAmount { get; set; }
    public bool IsCompleted { get; set; }
    public DateTime? CompletedAt { get; set; }

    public Student Student { get; set; } = null!;
    public Course Course { get; set; } = null!;
}
