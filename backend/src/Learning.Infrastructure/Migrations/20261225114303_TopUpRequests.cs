using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Learning.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class TopUpRequests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "RequestId",
                table: "payment_transactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "topup_requests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    StudentId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClaimedAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    ReceivedAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    TransactionNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    RejectReason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    ReviewedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_topup_requests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_topup_requests_students_StudentId",
                        column: x => x.StudentId,
                        principalTable: "students",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "CK_students_SomoniBalance",
                table: "students",
                sql: "\"SomoniBalance\" >= 0");

            migrationBuilder.CreateIndex(
                name: "IX_payment_transactions_StudentId_RequestId",
                table: "payment_transactions",
                columns: new[] { "StudentId", "RequestId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_topup_requests_StudentId_CreatedAt",
                table: "topup_requests",
                columns: new[] { "StudentId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_topup_requests_TransactionNumber",
                table: "topup_requests",
                column: "TransactionNumber",
                unique: true,
                filter: "\"Status\" <> 3");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "topup_requests");

            migrationBuilder.DropCheckConstraint(
                name: "CK_students_SomoniBalance",
                table: "students");

            migrationBuilder.DropIndex(
                name: "IX_payment_transactions_StudentId_RequestId",
                table: "payment_transactions");

            migrationBuilder.DropColumn(
                name: "RequestId",
                table: "payment_transactions");
        }
    }
}
