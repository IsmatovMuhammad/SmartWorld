using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A set of typed-answer questions authored by a teacher for students of a given CEFR level (A1–C2).
/// Students see an exercise only if they belong to one of the author's groups at the same level.
/// </summary>
public class Exercise : BaseEntity
{
    public Guid TeacherId { get; set; }
    public string CefrLevel { get; set; } = "A1";
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsPublished { get; set; } = true;

    public Teacher Teacher { get; set; } = null!;
    public ICollection<Question> Questions { get; set; } = [];
    public ICollection<ExerciseAttempt> Attempts { get; set; } = [];
}
