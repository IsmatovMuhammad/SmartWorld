using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// One finished run of a learning-path level. Repeating a level adds another row, so a student's
/// XP is the sum of <see cref="XpEarned"/> over all their rows.
/// </summary>
public class PathLevelCompletion : BaseEntity
{
    public Guid StudentId { get; set; }
    /// <summary>Level id from the learning-path catalog (Data/LearningPath/learning-path.json).</summary>
    public int LevelId { get; set; }
    public int XpEarned { get; set; }
    public int Mistakes { get; set; }
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;

    public Student Student { get; set; } = null!;
}
