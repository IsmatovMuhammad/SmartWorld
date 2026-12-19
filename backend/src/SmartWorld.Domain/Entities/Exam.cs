using SmartWorld.Domain.Common;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Domain.Entities;

public class Exam : BaseEntity
{
    public Guid CourseId { get; set; }
    public Guid? GroupId { get; set; }
    public Guid TeacherId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public ExamType Type { get; set; }
    public int DurationMinutes { get; set; } = 60;
    public decimal PassingScorePercent { get; set; } = 60m;
    public DateTime ScheduledAt { get; set; }
    public bool IsPublished { get; set; } = true;

    public Course Course { get; set; } = null!;
    public Group? Group { get; set; }
    public Teacher Teacher { get; set; } = null!;
    public ICollection<ExamResult> Results { get; set; } = [];
}
