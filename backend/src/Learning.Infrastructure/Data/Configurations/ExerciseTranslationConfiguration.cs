using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class ExerciseTranslationConfiguration : IEntityTypeConfiguration<ExerciseTranslation>
{
    public void Configure(EntityTypeBuilder<ExerciseTranslation> builder)
    {
        builder.ToTable("exercise_translations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Language).IsRequired().HasMaxLength(5);
        builder.Property(x => x.Prompt).IsRequired().HasMaxLength(2000);
        builder.Property(x => x.Hint).IsRequired().HasMaxLength(1000);
        builder.Property(x => x.Answers).IsRequired().HasDefaultValue(string.Empty);

        builder.HasOne(x => x.Exercise)
            .WithMany()
            .HasForeignKey(x => x.ExerciseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.ExerciseId, x.Language }).IsUnique().HasFilter("\"IsDeleted\" = FALSE");
    }
}
