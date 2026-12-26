using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;
using Learning.Infrastructure.Identity;

namespace Learning.Infrastructure.Data.Configurations;

public class StudentConfiguration : IEntityTypeConfiguration<Student>
{
    public void Configure(EntityTypeBuilder<Student> builder)
    {
        // The last guard: whatever the code does, the database never lets the balance go below zero.
        builder.ToTable("students", t => t.HasCheckConstraint("CK_students_SomoniBalance", "\"SomoniBalance\" >= 0"));
        builder.HasKey(x => x.Id);

        builder.Property(x => x.FirstName).IsRequired().HasMaxLength(100);
        builder.Property(x => x.LastName).IsRequired().HasMaxLength(100);
        builder.Property(x => x.PhoneNumber).HasMaxLength(30);
        builder.Property(x => x.ProfileImageUrl).HasMaxLength(500);
        builder.Property(x => x.ParentName).HasMaxLength(150);
        builder.Property(x => x.ParentPhoneNumber).HasMaxLength(30);
        builder.Property(x => x.MotherPhoneNumber).HasMaxLength(30);

        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Student>(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Branch)
            .WithMany(b => b.Students)
            .HasForeignKey(x => x.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.UserId).IsUnique();
        builder.HasIndex(x => x.BranchId);
        builder.Property(x => x.SomoniBalance).HasPrecision(18, 2);
        builder.HasIndex(x => x.TotalCoins);
    }
}
