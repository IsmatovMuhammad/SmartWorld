using SmartWorld.Domain.Common;
using SmartWorld.Domain.Enums;

namespace SmartWorld.Domain.Entities;

public class CoinTransaction : BaseEntity
{
    public Guid StudentId { get; set; }
    public int Amount { get; set; }
    public CoinTransactionType Type { get; set; }
    public Guid? ReferenceId { get; set; }
    public string Description { get; set; } = string.Empty;
    public int BalanceAfter { get; set; }

    public Student Student { get; set; } = null!;
}
