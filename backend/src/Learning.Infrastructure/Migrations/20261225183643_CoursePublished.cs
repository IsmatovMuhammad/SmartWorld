using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Learning.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class CoursePublished : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsPublished",
                table: "lesson_courses",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // Courses that already have a lesson or another course inside stay visible; empty ones become drafts.
            migrationBuilder.Sql("""
                UPDATE lesson_courses c SET "IsPublished" = TRUE
                WHERE EXISTS (SELECT 1 FROM course_lessons l WHERE l."CourseId" = c."Id" AND NOT l."IsDeleted")
                   OR EXISTS (SELECT 1 FROM course_includes i WHERE i."ParentCourseId" = c."Id" AND NOT i."IsDeleted");
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsPublished",
                table: "lesson_courses");
        }
    }
}
