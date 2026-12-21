using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A named part of a <see cref="LessonCourse"/> that holds its own path of lessons, e.g. "Лекция",
/// "Практика" or "Подготовка к уроку". Admins add as many as they want; students go through them in order.
/// </summary>
public class CourseSection : BaseEntity
{
    public Guid CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public int OrderIndex { get; set; }

    public LessonCourse Course { get; set; } = null!;
    public ICollection<CourseLesson> Lessons { get; set; } = [];
}
