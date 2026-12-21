using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartWorld.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LessonNarration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Narration",
                table: "course_lessons",
                type: "character varying(20000)",
                maxLength: 20000,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "NarrationLanguage",
                table: "course_lessons",
                type: "character varying(5)",
                maxLength: 5,
                nullable: false,
                defaultValue: "ru");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Narration",
                table: "course_lessons");

            migrationBuilder.DropColumn(
                name: "NarrationLanguage",
                table: "course_lessons");
        }
    }
}
