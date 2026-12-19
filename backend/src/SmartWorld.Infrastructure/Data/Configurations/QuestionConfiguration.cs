using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class QuestionConfiguration : IEntityTypeConfiguration<Question>
{
    public void Configure(EntityTypeBuilder<Question> builder)
    {
        builder.ToTable("questions");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.PromptRu).HasMaxLength(1000);
        builder.Property(x => x.PromptTg).HasMaxLength(1000);
        builder.Property(x => x.CorrectAnswer).IsRequired().HasMaxLength(500);

        builder.HasOne(x => x.Exercise)
            .WithMany(e => e.Questions)
            .HasForeignKey(x => x.ExerciseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.ExerciseId, x.OrderIndex });
    }
}
