using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>A student has finished reading a <see cref="CourseLesson"/>. One row per student and lesson.</summary>
public class CourseLessonCompletion : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid LessonId { get; set; }
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;

    public Student Student { get; set; } = null!;
    public CourseLesson Lesson { get; set; } = null!;
}
