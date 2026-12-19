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
    /// <summary>Admin who created the invoice; null when the system generated it.</summary>
    public Guid? RecordedByUserId { get; set; }
    /// <summary>First day of the billed month (monthly invoices). Null for legacy one-off debts.</summary>
    public DateOnly? PeriodStart { get; set; }
    /// <summary>Last day of the billed month.</summary>
    public DateOnly? PeriodEnd { get; set; }

    public Student Student { get; set; } = null!;
    public Course Course { get; set; } = null!;
    public Group? Group { get; set; }
    public Branch? Branch { get; set; }
    public ICollection<PaymentTransaction> Transactions { get; set; } = [];
}
