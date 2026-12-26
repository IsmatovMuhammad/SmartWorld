namespace Learning.Application.DTOs.Learning;

public record ReorderRequest
{
    /// <summary>The ids in their new order. Items that are not named keep their places.</summary>
    public List<Guid> Ids { get; init; } = [];
}
