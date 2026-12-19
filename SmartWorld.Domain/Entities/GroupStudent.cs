using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// Tracks student membership in groups while preserving historical transitions.
/// </summary>
public class GroupStudent : BaseEntity
{
    public Guid GroupId { get; set; }
    public Guid StudentId { get; set; }
    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LeftAt { get; set; }
    public bool IsActive { get; set; } = true;

    public Group Group { get; set; } = null!;
    public Student Student { get; set; } = null!;
}
