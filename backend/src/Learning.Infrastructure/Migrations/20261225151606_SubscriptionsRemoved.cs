using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Learning.Infrastructure.Migrations
{
    /// <summary>
    /// Subscriptions are gone from the code. The old tables student_subscriptions and subscription_orders stay in the
    /// database on purpose: they hold the history of payments. The code no longer reads them.
    /// </summary>
    public partial class SubscriptionsRemoved : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "RequiresPlan",
                table: "course_sections",
                newName: "IsAiPractice");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "IsAiPractice",
                table: "course_sections",
                newName: "RequiresPlan");
        }
    }
}
