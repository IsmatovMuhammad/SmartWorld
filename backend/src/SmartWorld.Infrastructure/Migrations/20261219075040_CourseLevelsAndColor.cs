using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartWorld.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class CourseLevelsAndColor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Color",
                table: "courses",
                type: "character varying(7)",
                maxLength: 7,
                nullable: false,
                defaultValue: "#4F46E5");

            migrationBuilder.CreateTable(
                name: "course_levels",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrderIndex = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_course_levels", x => x.Id);
                    table.ForeignKey(
                        name: "FK_course_levels_courses_CourseId",
                        column: x => x.CourseId,
                        principalTable: "courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_course_levels_CourseId_OrderIndex",
                table: "course_levels",
                columns: new[] { "CourseId", "OrderIndex" });

            // Existing courses get the same 10 default levels a new course gets (default names: Title = NULL).
            migrationBuilder.Sql(@"
INSERT INTO course_levels (""Id"", ""CourseId"", ""OrderIndex"", ""Title"", ""CreatedAt"", ""IsDeleted"")
SELECT gen_random_uuid(), c.""Id"", n, NULL, now(), false
FROM courses c
CROSS JOIN generate_series(1, 10) AS n
WHERE NOT EXISTS (SELECT 1 FROM course_levels l WHERE l.""CourseId"" = c.""Id"");");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "course_levels");

            migrationBuilder.DropColumn(
                name: "Color",
                table: "courses");
        }
    }
}
