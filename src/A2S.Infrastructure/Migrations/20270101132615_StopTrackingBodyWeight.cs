using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace A2S.Infrastructure.Migrations
{
    /// <summary>
    /// Body weight is logged in MacroFactor, so the app no longer maps it. Nothing is deleted: the BodyWeightEntries table
    /// and the plans' StartWeightKg and Checkpoints columns stay as they are, and dropping them is a separate decision.
    /// </summary>
    public partial class StopTrackingBodyWeight : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // New plans no longer write a start weight. Checkpoints already defaults to an empty list.
            migrationBuilder.Sql("ALTER TABLE \"TrainingPlans\" ALTER COLUMN \"StartWeightKg\" DROP NOT NULL;");

            // The weigh-in habit leaves Today. Archiving keeps its history and can be undone.
            migrationBuilder.Sql("UPDATE \"Habits\" SET \"Archived\" = TRUE WHERE \"Type\" = 'Numeric' AND lower(\"Unit\") = 'kg';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // 80 kg was the fallback for a plan made without a start weight. Archived habits stay archived.
            migrationBuilder.Sql("UPDATE \"TrainingPlans\" SET \"StartWeightKg\" = 80 WHERE \"StartWeightKg\" IS NULL;");
            migrationBuilder.Sql("ALTER TABLE \"TrainingPlans\" ALTER COLUMN \"StartWeightKg\" SET NOT NULL;");
        }
    }
}
