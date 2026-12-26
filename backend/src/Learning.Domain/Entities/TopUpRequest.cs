using Learning.Domain.Common;
using Learning.Domain.Enums;

namespace Learning.Domain.Entities;

/// <summary>A student's request to add money, sent through Alif, to their somoni balance.</summary>
public class TopUpRequest : BaseEntity
{
    public Guid StudentId { get; set; }
    /// <summary>How much the student says was sent. Only a claim: it never goes to the balance by itself.</summary>
    public decimal ClaimedAmount { get; set; }
    /// <summary>How much the admin really found in Alif. This goes to the balance; null until the request is approved.</summary>
    public decimal? ReceivedAmount { get; set; }
    /// <summary>The operation number from the Alif receipt; the admin finds the money by it.</summary>
    public string TransactionNumber { get; set; } = string.Empty;
    public TopUpStatus Status { get; set; } = TopUpStatus.Pending;
    public string? RejectReason { get; set; }
    /// <summary>The admin who approved or rejected the request, and when.</summary>
    public Guid? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public Student Student { get; set; } = null!;
}
