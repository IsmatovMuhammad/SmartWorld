using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartWorld.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class CourseSections : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SectionId",
                table: "course_lessons",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateTable(
                name: "course_sections",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    OrderIndex = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_course_sections", x => x.Id);
                    table.ForeignKey(
                        name: "FK_course_sections_lesson_courses_CourseId",
                        column: x => x.CourseId,
                        principalTable: "lesson_courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            // Every existing course gets one section, "Лекция", and its lessons move into it,
            // so the foreign key below holds for rows created before sections existed.
            migrationBuilder.Sql(@"
                INSERT INTO course_sections (""Id"", ""CourseId"", ""Title"", ""OrderIndex"", ""CreatedAt"", ""IsDeleted"", ""DeletedAt"")
                SELECT gen_random_uuid(), c.""Id"", 'Лекция', 1, now(), c.""IsDeleted"", c.""DeletedAt""
                FROM lesson_courses c;

                UPDATE course_lessons l
                SET ""SectionId"" = s.""Id""
                FROM course_sections s
                WHERE s.""CourseId"" = l.""CourseId"";
            ");

            migrationBuilder.CreateIndex(
                name: "IX_course_lessons_SectionId",
                table: "course_lessons",
                column: "SectionId");

            migrationBuilder.CreateIndex(
                name: "IX_course_sections_CourseId_OrderIndex",
                table: "course_sections",
                columns: new[] { "CourseId", "OrderIndex" });

            migrationBuilder.AddForeignKey(
                name: "FK_course_lessons_course_sections_SectionId",
                table: "course_lessons",
                column: "SectionId",
                principalTable: "course_sections",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_course_lessons_course_sections_SectionId",
                table: "course_lessons");

            migrationBuilder.DropTable(
                name: "course_sections");

            migrationBuilder.DropIndex(
                name: "IX_course_lessons_SectionId",
                table: "course_lessons");

            migrationBuilder.DropColumn(
                name: "SectionId",
                table: "course_lessons");
        }
    }
}
