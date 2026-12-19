using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Lesson : BaseEntity
{
    public Guid CourseId { get; set; }
    public int OrderIndex { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string? VideoUrl { get; set; }
    public int EstimatedMinutes { get; set; } = 15;
    public bool IsPublished { get; set; } = true;

    public Course Course { get; set; } = null!;
    public ICollection<Homework> Homeworks { get; set; } = [];
    public ICollection<LessonCompletion> Completions { get; set; } = [];
}
