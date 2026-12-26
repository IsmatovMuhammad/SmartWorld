namespace Learning.Application.DTOs.Learning;

/// <summary>What the admin sends to approve a top-up: how much money really came to Alif. This amount goes to the balance.</summary>
public record ApproveTopUpRequest
{
    public decimal ReceivedAmount { get; init; }
}
