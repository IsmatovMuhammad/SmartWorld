using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class JournalDayConfiguration : IEntityTypeConfiguration<JournalDay>
{
    public void Configure(EntityTypeBuilder<JournalDay> builder)
    {
        builder.ToTable("journal_days");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Comment).HasMaxLength(1000);

        builder.HasOne(x => x.Group).WithMany().HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.GroupId, x.Date });
        builder.HasIndex(x => new { x.StudentId, x.GroupId });
    }
}
