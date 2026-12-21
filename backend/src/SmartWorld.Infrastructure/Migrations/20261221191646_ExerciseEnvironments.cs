using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartWorld.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ExerciseEnvironments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CodeLanguage",
                table: "course_lesson_exercises",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "Difficulty",
                table: "course_lesson_exercises",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "Environment",
                table: "course_lesson_exercises",
                type: "character varying(12)",
                maxLength: 12,
                nullable: false,
                defaultValue: "editor");

            // Tasks made before dialects existed ran on PostgreSQL.
            migrationBuilder.Sql("UPDATE course_lesson_exercises SET \"CodeLanguage\" = 'postgresql' WHERE \"Kind\" = 'sql';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CodeLanguage",
                table: "course_lesson_exercises");

            migrationBuilder.DropColumn(
                name: "Difficulty",
                table: "course_lesson_exercises");

            migrationBuilder.DropColumn(
                name: "Environment",
                table: "course_lesson_exercises");
        }
    }
}
