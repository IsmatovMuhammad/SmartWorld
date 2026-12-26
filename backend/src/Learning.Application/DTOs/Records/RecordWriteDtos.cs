namespace Learning.Application.DTOs.Records;

// Requests used to create and change records.

// ---------- Expenses ----------

public record ExpenseRequest
{
    public string Title { get; init; } = string.Empty;
    public string Category { get; init; } = "Other";
    public decimal Amount { get; init; }
    public DateTime ExpenseDate { get; init; }
    public string? Description { get; init; }
    public Guid? BranchId { get; init; }
}
