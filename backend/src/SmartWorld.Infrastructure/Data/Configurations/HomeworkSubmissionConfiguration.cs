using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class HomeworkSubmissionConfiguration : IEntityTypeConfiguration<HomeworkSubmission>
{
    public void Configure(EntityTypeBuilder<HomeworkSubmission> builder)
    {
        builder.ToTable("homework_submissions");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.AnswerText).IsRequired().HasMaxLength(4000);
        builder.Property(x => x.AttachmentUrl).HasMaxLength(500);
        builder.Property(x => x.TeacherFeedback).HasMaxLength(2000);

        builder.HasOne(x => x.Homework)
            .WithMany(h => h.Submissions)
            .HasForeignKey(x => x.HomeworkId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Student)
            .WithMany(s => s.HomeworkSubmissions)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.HomeworkId, x.StudentId }).IsUnique();
    }
}
