using SmartWorld.Domain.Common;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Domain.Entities;

public class Payment : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid CourseId { get; set; }
    public Guid? GroupId { get; set; }
    public Guid? BranchId { get; set; }
    public decimal TotalCoursePrice { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RemainingDebt { get; set; }
    public DateTime DueDate { get; set; }
    public DateTime? PaidAt { get; set; }
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; } = PaymentStatus.Unpaid;
    public string ReceiptNumber { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public Guid RecordedByUserId { get; set; }

    public Student Student { get; set; } = null!;
    public Course Course { get; set; } = null!;
    public Group? Group { get; set; }
    public Branch? Branch { get; set; }
}
