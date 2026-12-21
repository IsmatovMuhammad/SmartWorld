using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class WordCardConfiguration : IEntityTypeConfiguration<WordCard>
{
    public void Configure(EntityTypeBuilder<WordCard> builder)
    {
        builder.ToTable("word_cards");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Word).IsRequired().HasMaxLength(100);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.StudentId, x.Word }).IsUnique();
        builder.HasIndex(x => new { x.StudentId, x.DueDate });
    }
}
