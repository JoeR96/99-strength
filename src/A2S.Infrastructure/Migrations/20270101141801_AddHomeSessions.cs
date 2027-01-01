using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace A2S.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddHomeSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Work",
                table: "SessionCompletions",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HomeSessionKey",
                table: "MobilityRoutines",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_MobilityRoutines_UserId_HomeSessionKey",
                table: "MobilityRoutines",
                columns: new[] { "UserId", "HomeSessionKey" },
                unique: true,
                filter: "\"HomeSessionKey\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_MobilityRoutines_UserId_HomeSessionKey",
                table: "MobilityRoutines");

            migrationBuilder.DropColumn(
                name: "Work",
                table: "SessionCompletions");

            migrationBuilder.DropColumn(
                name: "HomeSessionKey",
                table: "MobilityRoutines");
        }
    }
}
