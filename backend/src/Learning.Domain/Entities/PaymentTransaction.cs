using Learning.Domain.Common;
using Learning.Domain.Enums;

namespace Learning.Domain.Entities;

/// <summary>
/// One movement of money for a student: a payment applied to a monthly invoice, or (PaymentId null)
/// an advance that went to the student's somoni balance. Revenue is the sum of Admin-source rows.
/// </summary>
public class PaymentTransaction : BaseEntity
{
    public Guid StudentId { get; set; }
    public Guid? PaymentId { get; set; }
    public decimal Amount { get; set; }
    public PaymentSource Source { get; set; } = PaymentSource.Admin;
    public PaymentMethod Method { get; set; } = PaymentMethod.Cash;
    public DateTime PaidAt { get; set; } = DateTime.UtcNow;
    public Guid? RecordedByUserId { get; set; }
    public string? Notes { get; set; }
    /// <summary>Unique number of one purchase, made by the website. A second click sends the same number, so money is not taken twice.</summary>
    public Guid? RequestId { get; set; }

    public Student Student { get; set; } = null!;
    public Payment? Payment { get; set; }
}
