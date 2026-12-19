using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// Recorded only when a student explicitly marks a lesson as completed.
/// </summary>
public class LessonCompletion : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid LessonId { get; set; }
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;

    public Student Student { get; set; } = null!;
    public Lesson Lesson { get; set; } = null!;
}
