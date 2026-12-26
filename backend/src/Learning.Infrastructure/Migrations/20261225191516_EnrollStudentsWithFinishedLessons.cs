using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Learning.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EnrollStudentsWithFinishedLessons : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Until now a finished lesson counted as joining. From now on only an enrollment does, because the first lesson
            // of a course with a price is free. Whoever has already studied a course keeps it.
            migrationBuilder.Sql("""
                INSERT INTO lesson_course_enrollments ("Id", "StudentId", "CourseId", "EnrolledAt", "CreatedAt", "IsDeleted")
                SELECT gen_random_uuid(), c."StudentId", l."CourseId", MIN(c."CompletedAt"), NOW(), FALSE
                FROM course_lesson_completions c
                JOIN course_lessons l ON l."Id" = c."LessonId"
                GROUP BY c."StudentId", l."CourseId"
                ON CONFLICT ("StudentId", "CourseId") DO NOTHING;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // The added enrollments stay: they cannot be told apart from the others.
        }
    }
}
