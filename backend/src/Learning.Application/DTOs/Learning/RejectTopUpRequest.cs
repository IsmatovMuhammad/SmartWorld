namespace Learning.Application.DTOs.Learning;

/// <summary>What the admin sends when the money of a top-up was not found. The student sees the reason.</summary>
public record RejectTopUpRequest
{
    public string? Reason { get; init; }
}
