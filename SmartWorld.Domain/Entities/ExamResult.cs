using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class ExamResult : BaseEntity
{
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public decimal Percentage { get; set; }
    public bool IsPassed { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? SubmittedAt { get; set; }
    public string? TeacherRemarks { get; set; }

    public Exam Exam { get; set; } = null!;
    public Student Student { get; set; } = null!;
}
