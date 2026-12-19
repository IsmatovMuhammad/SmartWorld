using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class StudentAnswerConfiguration : IEntityTypeConfiguration<StudentAnswer>
{
    public void Configure(EntityTypeBuilder<StudentAnswer> builder)
    {
        builder.ToTable("student_answers");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.TextAnswer).IsRequired().HasMaxLength(500);

        builder.HasOne(x => x.ExerciseAttempt)
            .WithMany(a => a.Answers)
            .HasForeignKey(x => x.ExerciseAttemptId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Question)
            .WithMany(q => q.StudentAnswers)
            .HasForeignKey(x => x.QuestionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.ExerciseAttemptId, x.QuestionId }).IsUnique();
    }
}
