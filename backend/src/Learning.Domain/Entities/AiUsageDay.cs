using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>How many times a student used the AI practice on one day.</summary>
public class AiUsageDay : BaseEntity
{
    public Guid StudentId { get; set; }
    public DateOnly Day { get; set; }
    public int Count { get; set; }

    public Student Student { get; set; } = null!;
}
