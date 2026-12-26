using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>
/// One course placed inside another, e.g. "SQL" and "C#" inside ".NET". The inner course is not copied:
/// it stays one course with the same lessons and progress, only its name inside the outer course may differ.
/// </summary>
public class CourseInclude : BaseEntity
{
    /// <summary>The outer course (".NET").</summary>
    public Guid ParentCourseId { get; set; }
    /// <summary>The course shown inside it ("SQL").</summary>
    public Guid ChildCourseId { get; set; }
    /// <summary>The name of the inner course inside the outer one, or null to use its own name.</summary>
    public string? Title { get; set; }
    public int OrderIndex { get; set; }

    public LessonCourse ParentCourse { get; set; } = null!;
    public LessonCourse ChildCourse { get; set; } = null!;
}
