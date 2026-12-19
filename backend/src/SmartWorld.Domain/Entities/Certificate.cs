using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Certificate : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid CourseId { get; set; }
    public string CertificateNumber { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; } = DateTime.UtcNow;
    public decimal FinalScorePercent { get; set; }
    public Guid IssuedByUserId { get; set; }

    public Student Student { get; set; } = null!;
    public Course Course { get; set; } = null!;
}
