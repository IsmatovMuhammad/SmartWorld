using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;
using SmartWorld.Infrastructure.Identity;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("payments");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.TotalCoursePrice).HasPrecision(18, 2);
        builder.Property(x => x.DiscountAmount).HasPrecision(18, 2);
        builder.Property(x => x.PaidAmount).HasPrecision(18, 2);
        builder.Property(x => x.RemainingDebt).HasPrecision(18, 2);
        builder.Property(x => x.ReceiptNumber).IsRequired().HasMaxLength(64);
        builder.Property(x => x.Notes).HasMaxLength(1000);

        builder.HasOne(x => x.Student)
            .WithMany(s => s.Payments)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Course)
            .WithMany(c => c.Payments)
            .HasForeignKey(x => x.CourseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Group)
            .WithMany(g => g.Payments)
            .HasForeignKey(x => x.GroupId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.Branch)
            .WithMany(b => b.Payments)
            .HasForeignKey(x => x.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(x => x.RecordedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.ReceiptNumber).IsUnique();
        builder.HasIndex(x => new { x.StudentId, x.Status });
        builder.HasIndex(x => x.DueDate);
        // One monthly invoice per student, group and month.
        builder.HasIndex(x => new { x.StudentId, x.GroupId, x.PeriodStart })
            .IsUnique()
            .HasFilter("\"PeriodStart\" IS NOT NULL AND \"IsDeleted\" = false");
    }
}
