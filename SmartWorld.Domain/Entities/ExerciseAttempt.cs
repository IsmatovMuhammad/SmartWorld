using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A finished exercise run. Attempts are only stored when the student submits all answers.
/// </summary>
public class ExerciseAttempt : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid ExerciseId { get; set; }
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;
    public int TotalQuestions { get; set; }
    public int CorrectAnswers { get; set; }
    public decimal ScorePercent { get; set; }
    public bool IsPassed { get; set; }

    public Student Student { get; set; } = null!;
    public Exercise Exercise { get; set; } = null!;
    public ICollection<StudentAnswer> Answers { get; set; } = [];
}
