using SmartWorld.Domain.Common;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Domain.Entities;

public class Expense : BaseEntity
{
    public Guid? BranchId { get; set; }
    public string Title { get; set; } = string.Empty;
    public ExpenseCategory Category { get; set; }
    public decimal Amount { get; set; }
    public DateTime ExpenseDate { get; set; } = DateTime.UtcNow;
    public string? Description { get; set; }
    public string? ReceiptDocumentUrl { get; set; }
    public Guid RecordedByUserId { get; set; }

    public Branch? Branch { get; set; }
}
