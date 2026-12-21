using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class LeoChatEntryConfiguration : IEntityTypeConfiguration<LeoChatEntry>
{
    public void Configure(EntityTypeBuilder<LeoChatEntry> builder)
    {
        builder.ToTable("leo_chat_entries");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Role).IsRequired().HasMaxLength(20);
        builder.Property(x => x.Content).IsRequired().HasMaxLength(4000);
        builder.Property(x => x.Say).HasMaxLength(4000);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.StudentId, x.CreatedAt });
    }
}
