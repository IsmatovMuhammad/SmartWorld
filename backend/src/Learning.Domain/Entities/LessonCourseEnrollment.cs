using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>A student has joined a <see cref="LessonCourse"/>. One row per student and course.</summary>
public class LessonCourseEnrollment : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid CourseId { get; set; }
    public DateTime EnrolledAt { get; set; } = DateTime.UtcNow;

    public Student Student { get; set; } = null!;
    public LessonCourse Course { get; set; } = null!;
}
