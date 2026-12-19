using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class ExerciseAttemptConfiguration : IEntityTypeConfiguration<ExerciseAttempt>
{
    public void Configure(EntityTypeBuilder<ExerciseAttempt> builder)
    {
        builder.ToTable("exercise_attempts");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.ScorePercent).HasPrecision(5, 2);

        builder.HasOne(x => x.Student)
            .WithMany(s => s.ExerciseAttempts)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Exercise)
            .WithMany(e => e.Attempts)
            .HasForeignKey(x => x.ExerciseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.StudentId, x.ExerciseId });
        builder.HasIndex(x => x.CompletedAt);
    }
}
