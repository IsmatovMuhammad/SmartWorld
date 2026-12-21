using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>A day on which the student practised words; used for the words streak.</summary>
public class WordPracticeDay : BaseEntity
{
    public Guid StudentId { get; set; }
    public DateOnly Day { get; set; }

    public Student Student { get; set; } = null!;
}
