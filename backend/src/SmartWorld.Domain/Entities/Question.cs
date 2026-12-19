using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A question whose prompt is written in Russian and/or Tajik; the student types the English answer.
/// CorrectAnswer may list several accepted answers separated by ';'.
/// </summary>
public class Question : BaseEntity
{
    public Guid ExerciseId { get; set; }
    public int OrderIndex { get; set; }
    public string? PromptRu { get; set; }
    public string? PromptTg { get; set; }
    public string CorrectAnswer { get; set; } = string.Empty;

    public Exercise Exercise { get; set; } = null!;
    public ICollection<StudentAnswer> StudentAnswers { get; set; } = [];
}
