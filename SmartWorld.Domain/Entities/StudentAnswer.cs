using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class StudentAnswer : BaseEntity
{
    public Guid ExerciseAttemptId { get; set; }
    public Guid QuestionId { get; set; }
    public string TextAnswer { get; set; } = string.Empty;
    public bool IsCorrect { get; set; }

    public ExerciseAttempt ExerciseAttempt { get; set; } = null!;
    public Question Question { get; set; } = null!;
}
