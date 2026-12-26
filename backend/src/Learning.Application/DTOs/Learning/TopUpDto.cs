namespace Learning.Application.DTOs.Learning;

/// <summary>One top-up request, as the student sees it in the history and the admin in the list.</summary>
public record TopUpDto
{
    public Guid Id { get; init; }
    public string StudentName { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public decimal ClaimedAmount { get; init; }
    /// <summary>Null until an admin approves the request.</summary>
    public decimal? ReceivedAmount { get; init; }
    public string TransactionNumber { get; init; } = string.Empty;
    /// <summary>Pending, Approved or Rejected.</summary>
    public string Status { get; init; } = string.Empty;
    public string? RejectReason { get; init; }
    public DateTime CreatedAt { get; init; }
}
