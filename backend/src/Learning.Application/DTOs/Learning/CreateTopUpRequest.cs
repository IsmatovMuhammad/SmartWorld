namespace Learning.Application.DTOs.Learning;

/// <summary>What the student sends after paying in Alif. The amount is only a claim: the balance changes after an admin checks it.</summary>
public record CreateTopUpRequest
{
    public decimal Amount { get; init; }
    public string TransactionNumber { get; init; } = string.Empty;
}
