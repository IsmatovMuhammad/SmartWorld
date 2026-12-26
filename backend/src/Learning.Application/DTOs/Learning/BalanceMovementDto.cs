namespace Learning.Application.DTOs.Learning;

/// <summary>One change of the student's balance: money that came (plus) or was spent (minus).</summary>
public record BalanceMovementDto
{
    public Guid Id { get; init; }
    public DateTime Date { get; init; }
    /// <summary>In somoni; negative when the money was spent.</summary>
    public decimal Amount { get; init; }
    /// <summary>What the money was spent on: the name of the course. Null when money came.</summary>
    public string? SpentOn { get; init; }
}
