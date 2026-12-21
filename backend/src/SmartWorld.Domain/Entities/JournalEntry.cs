using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// End of the week for one student of a group: bonus, exam and the week's total (0–100).
/// The total is the day marks plus one point per day present, plus bonus and exam.
/// Week 1 is the calendar week (Monday to Sunday) in which the group started.
/// </summary>
public class JournalEntry : BaseEntity
{
    public Guid GroupId { get; set; }
    public Guid StudentId { get; set; }
    public Guid TeacherId { get; set; }
    public int WeekNumber { get; set; }
    /// <summary>The week's total, 0–100.</summary>
    public int Score { get; set; }
    public int Bonus { get; set; }
    public int? Exam { get; set; }
    public string? Comment { get; set; }

    public Group Group { get; set; } = null!;
    public Student Student { get; set; } = null!;
}
