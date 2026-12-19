using SmartWorld.Domain.Common;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Domain.Entities;

public class Attendance : BaseEntity
{
    public Guid GroupId { get; set; }
    public Guid StudentId { get; set; }
    public Guid TeacherId { get; set; }
    public DateOnly LessonDate { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public AttendanceStatus Status { get; set; }
    public string? Note { get; set; }

    public Group Group { get; set; } = null!;
    public Student Student { get; set; } = null!;
    public Teacher Teacher { get; set; } = null!;
}
