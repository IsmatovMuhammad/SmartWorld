using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Schedule : BaseEntity
{
    public Guid GroupId { get; set; }
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public string? Room { get; set; }
    public bool IsActive { get; set; } = true;

    public Group Group { get; set; } = null!;
}
