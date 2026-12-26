using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class LessonCourseConfiguration : IEntityTypeConfiguration<LessonCourse>
{
    public void Configure(EntityTypeBuilder<LessonCourse> builder)
    {
        builder.ToTable("lesson_courses");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Title).IsRequired().HasMaxLength(120);
        builder.Property(x => x.Description).HasMaxLength(500);
        builder.Property(x => x.Emoji).IsRequired().HasMaxLength(16);
        builder.Property(x => x.Color).IsRequired().HasMaxLength(7);
        builder.Property(x => x.Category).IsRequired().HasMaxLength(20).HasDefaultValue(LessonCourse.CategoryProgramming);
        // No HasDefaultValue: EF would then save a free course (0) with the default price.
        builder.Property(x => x.Price).HasPrecision(18, 2);
        builder.Property(x => x.BundlePrice).HasPrecision(18, 2);
        builder.Property(x => x.ImageStoredName).HasMaxLength(100);
        builder.Property(x => x.ImageContentType).HasMaxLength(50);
        builder.HasIndex(x => x.OrderIndex);
    }
}

public class CourseLessonConfiguration : IEntityTypeConfiguration<CourseLesson>
{
    public void Configure(EntityTypeBuilder<CourseLesson> builder)
    {
        builder.ToTable("course_lessons");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Title).IsRequired().HasMaxLength(120);
        builder.Property(x => x.Content).IsRequired().HasMaxLength(20000);
        builder.Property(x => x.Emoji).IsRequired().HasMaxLength(16);
        builder.Property(x => x.Narration).IsRequired().HasMaxLength(20000).HasDefaultValue(string.Empty);
        builder.Property(x => x.NarrationLanguage).IsRequired().HasMaxLength(5).HasDefaultValue("ru");

        builder.HasOne(x => x.Course)
            .WithMany(c => c.Lessons)
            .HasForeignKey(x => x.CourseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Section)
            .WithMany(s => s.Lessons)
            .HasForeignKey(x => x.SectionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.CourseId, x.OrderIndex });
    }
}

public class CourseSectionConfiguration : IEntityTypeConfiguration<CourseSection>
{
    public void Configure(EntityTypeBuilder<CourseSection> builder)
    {
        builder.ToTable("course_sections");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Title).IsRequired().HasMaxLength(80);

        builder.HasOne(x => x.Course)
            .WithMany(c => c.Sections)
            .HasForeignKey(x => x.CourseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.CourseId, x.OrderIndex });
    }
}

public class CourseLessonFileConfiguration : IEntityTypeConfiguration<CourseLessonFile>
{
    public void Configure(EntityTypeBuilder<CourseLessonFile> builder)
    {
        builder.ToTable("course_lesson_files");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.FileName).IsRequired().HasMaxLength(255);
        builder.Property(x => x.ContentType).IsRequired().HasMaxLength(150);
        builder.Property(x => x.StoredName).IsRequired().HasMaxLength(100);

        builder.HasOne(x => x.Lesson)
            .WithMany(l => l.Files)
            .HasForeignKey(x => x.LessonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class CourseLessonCompletionConfiguration : IEntityTypeConfiguration<CourseLessonCompletion>
{
    public void Configure(EntityTypeBuilder<CourseLessonCompletion> builder)
    {
        builder.ToTable("course_lesson_completions");
        builder.HasKey(x => x.Id);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Lesson)
            .WithMany()
            .HasForeignKey(x => x.LessonId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.StudentId, x.LessonId }).IsUnique();
    }
}

public class CourseLessonExerciseConfiguration : IEntityTypeConfiguration<CourseLessonExercise>
{
    public void Configure(EntityTypeBuilder<CourseLessonExercise> builder)
    {
        builder.ToTable("course_lesson_exercises");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Kind).IsRequired().HasMaxLength(10);
        builder.Property(x => x.CodeLanguage).IsRequired().HasMaxLength(20).HasDefaultValue(string.Empty);
        builder.Property(x => x.Environment).IsRequired().HasMaxLength(12).HasDefaultValue(CourseLessonExercise.EnvEditor);
        builder.Property(x => x.Difficulty).HasDefaultValue(1);
        builder.Property(x => x.Prompt).IsRequired().HasMaxLength(2000);
        builder.Property(x => x.Setup).IsRequired().HasMaxLength(20000);
        builder.Property(x => x.Solution).IsRequired().HasMaxLength(4000);
        builder.Property(x => x.Hint).IsRequired().HasMaxLength(1000);
        builder.HasIndex(x => new { x.LessonId, x.OrderIndex });

        builder.HasOne(x => x.Lesson)
            .WithMany(l => l.Exercises)
            .HasForeignKey(x => x.LessonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
