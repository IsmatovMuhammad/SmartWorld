using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>One lesson day in the class journal: attendance, a mark from 1 to 5 and a comment for one student.</summary>
public class JournalDay : BaseEntity
{
    public Guid GroupId { get; set; }
    public Guid StudentId { get; set; }
    public Guid TeacherId { get; set; }
    public DateOnly Date { get; set; }
    public bool Present { get; set; }
    public int? Score { get; set; }
    public string? Comment { get; set; }

    public Group Group { get; set; } = null!;
    public Student Student { get; set; } = null!;
}
