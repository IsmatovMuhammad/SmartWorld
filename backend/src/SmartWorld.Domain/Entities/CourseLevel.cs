using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// An ordered level inside a course (Level 1 … Level N). A null <see cref="Title"/> means the default
/// name, which clients show translated as "Level {OrderIndex}"; a renamed level stores the admin's title.
/// </summary>
public class CourseLevel : BaseEntity
{
    public Guid CourseId { get; set; }
    public int OrderIndex { get; set; }
    public string? Title { get; set; }

    public Course Course { get; set; } = null!;
}
