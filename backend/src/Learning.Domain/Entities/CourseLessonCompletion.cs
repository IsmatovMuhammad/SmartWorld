using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>A student has finished reading a <see cref="CourseLesson"/>. One row per student and lesson.</summary>
public class CourseLessonCompletion : BaseEntity
{
    public const int MaxStars = 3;

    public Guid StudentId { get; set; }
    public Guid LessonId { get; set; }
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;
    /// <summary>The best result of the practice, 1 to 3; 0 when the lesson has no practice with stars.</summary>
    public int Stars { get; set; }

    public Student Student { get; set; } = null!;
    public CourseLesson Lesson { get; set; } = null!;
}
