using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class TopUpRequestConfiguration : IEntityTypeConfiguration<TopUpRequest>
{
    public void Configure(EntityTypeBuilder<TopUpRequest> builder)
    {
        builder.ToTable("topup_requests");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.ClaimedAmount).HasPrecision(18, 2);
        builder.Property(x => x.ReceivedAmount).HasPrecision(18, 2);
        builder.Property(x => x.TransactionNumber).HasMaxLength(40);
        builder.Property(x => x.RejectReason).HasMaxLength(300);
        // Restrict: a student with money history cannot be erased from the database.
        builder.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(x => new { x.StudentId, x.CreatedAt });
        // One receipt is counted once. A rejected number (3) may be sent again.
        builder.HasIndex(x => x.TransactionNumber).IsUnique().HasFilter("\"Status\" <> 3");
    }
}
