using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class WordPracticeDayConfiguration : IEntityTypeConfiguration<WordPracticeDay>
{
    public void Configure(EntityTypeBuilder<WordPracticeDay> builder)
    {
        builder.ToTable("word_practice_days");
        builder.HasKey(x => x.Id);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.StudentId, x.Day }).IsUnique();
    }
}
