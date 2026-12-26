using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class LessonExampleConfiguration : IEntityTypeConfiguration<LessonExample>
{
    public void Configure(EntityTypeBuilder<LessonExample> builder)
    {
        builder.ToTable("lesson_examples");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Language).IsRequired().HasMaxLength(5);
        builder.Property(x => x.CodeLanguage).IsRequired().HasMaxLength(20);
        builder.Property(x => x.Setup).IsRequired().HasMaxLength(20000);
        builder.Property(x => x.Code).IsRequired().HasMaxLength(4000);

        // The steps are always read together with the code, so they are kept in one JSON column.
        builder.OwnsMany(x => x.Steps, steps => steps.ToJson());

        builder.HasOne(x => x.Lesson)
            .WithMany()
            .HasForeignKey(x => x.LessonId)
            .OnDelete(DeleteBehavior.Cascade);

        // A deleted example stays in the table (soft delete) and must not block a new one.
        builder.HasIndex(x => new { x.LessonId, x.Language }).IsUnique().HasFilter("\"IsDeleted\" = FALSE");
    }
}
