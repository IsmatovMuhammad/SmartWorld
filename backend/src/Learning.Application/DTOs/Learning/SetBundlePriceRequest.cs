namespace Learning.Application.DTOs.Learning;

/// <summary>The lower price of a course bought together with all the courses inside it.</summary>
public record SetBundlePriceRequest
{
    /// <summary>In somoni. Null takes the discount away.</summary>
    public decimal? Price { get; init; }
}
