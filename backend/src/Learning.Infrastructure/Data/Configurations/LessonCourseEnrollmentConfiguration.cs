using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class LessonCourseEnrollmentConfiguration : IEntityTypeConfiguration<LessonCourseEnrollment>
{
    public void Configure(EntityTypeBuilder<LessonCourseEnrollment> builder)
    {
        builder.ToTable("lesson_course_enrollments");
        builder.HasKey(x => x.Id);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Course)
            .WithMany()
            .HasForeignKey(x => x.CourseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.StudentId, x.CourseId }).IsUnique();
    }
}
