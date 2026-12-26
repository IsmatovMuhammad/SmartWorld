namespace Learning.Application.DTOs.Learning;

/// <summary>Everything the student needs to top up the balance: where to send the money, how much there is now, and their own requests.</summary>
public record TopUpPageDto
{
    /// <summary>Empty when the number is not set on the server: then topping up is closed.</summary>
    public string AlifNumber { get; init; } = string.Empty;
    public decimal SomoniBalance { get; init; }
    /// <summary>The newest first.</summary>
    public List<TopUpDto> Requests { get; init; } = [];
}
