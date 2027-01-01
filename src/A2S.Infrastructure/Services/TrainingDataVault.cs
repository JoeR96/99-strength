using System.Text.Json;
using System.Text.Json.Nodes;
using A2S.Application.Interfaces;
using A2S.Domain.Common;
using A2S.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace A2S.Infrastructure.Services;

/// <summary>
/// <see cref="ITrainingDataVault"/> over the tables themselves: rows go out through <c>to_jsonb</c> and back
/// through <c>jsonb_populate_record</c>, so nothing is lost to a DTO that forgot a column.
/// </summary>
public sealed class TrainingDataVault : ITrainingDataVault
{
    private const string OwnRow = "t.\"UserId\" = {0}";
    private const string OfWorkout = "t.\"WorkoutId\" IN (SELECT \"Id\" FROM \"Workouts\" WHERE \"UserId\" = {0})";

    /// <summary>
    /// What is wiped, parents before children (the restore order; the wipe runs it backwards), each with the
    /// condition that makes a row the user's. Hevy links to exercise templates stay, or the app would create
    /// the same custom exercises in Hevy again.
    /// </summary>
    public static IReadOnlyList<(string Table, string Where)> Tables { get; } =
    [
        ("Workouts", OwnRow),
        ("Exercises", OfWorkout),
        ("ExerciseProgressions", $"t.\"ExerciseId\" IN (SELECT t.\"Id\" FROM \"Exercises\" t WHERE {OfWorkout})"),
        ("CardioProtocols", OwnRow),
        ("CardioTracks", OwnRow),
        ("MobilityRoutines", OwnRow),
        ("TrainingPlans", OwnRow),
        ("SessionCompletions", "t.\"TrainingPlanId\" IN (SELECT \"Id\" FROM \"TrainingPlans\" WHERE \"UserId\" = {0})"),
        ("HabitLogs", OwnRow),
        // Nothing in the app reads or writes weigh-ins any more; the old rows are still the person's data.
        ("BodyWeightEntries", OwnRow),
        ("ReadinessEntries", OwnRow),
        ("MobilityChecks", OwnRow),
        ("FinisherSchedules", OwnRow),
        ("HevyWorkoutSnapshots", OwnRow),
        ("HevyWorkoutPosts", OwnRow),
        ("HevyLinks", OwnRow + " AND t.\"Kind\" <> 'Template'")
    ];

    /// <summary>What a wipe leaves alone. Every table is in one list or the other (pinned by a test).</summary>
    public static IReadOnlyList<string> Kept { get; } =
    [
        "Users", "Habits", "ApiTokens", "PushSubscriptions", "PushNudgeLogs", "HevyPullCursors", "UserChangeLogs",
        "IdempotencyRecords", "DataProtectionKeys", "ExerciseDefinitions", "TrainingBackups"
    ];

    private readonly A2SDbContext _db;
    private readonly TimeProvider _time;

    public TrainingDataVault(A2SDbContext db, TimeProvider time)
    {
        _db = db;
        _time = time;
    }

    public async Task<string> ExportAsync(UserId userId, CancellationToken ct)
    {
        var data = new JsonObject();
        foreach (var (table, where) in Tables)
        {
            data[table] = await RowsAsync($"SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]')::text AS \"Value\" FROM \"{table}\" t WHERE {where}", userId, ct);
        }

        data["Habits"] = await RowsAsync("SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]')::text AS \"Value\" FROM \"Habits\" t WHERE t.\"UserId\" = {0}", userId, ct);
        return new JsonObject { ["exportedAt"] = _time.GetUtcNow(), ["data"] = data }.ToJsonString(new JsonSerializerOptions { WriteIndented = true });
    }

    public Task<TrainingBackupDto?> WipeAsync(UserId userId, CancellationToken ct) =>
        InTransactionAsync(async () => await MoveToBackupAsync(userId, ct) is { } backup ? Describe(backup) : null, ct);

    public async Task<IReadOnlyList<TrainingBackupDto>> ListBackupsAsync(UserId userId, CancellationToken ct)
    {
        var backups = await _db.Set<TrainingBackup>().AsNoTracking()
            .Where(b => b.UserId == userId.Value).OrderByDescending(b => b.CreatedAtUtc).ToListAsync(ct);
        return backups.Select(Describe).ToList();
    }

    public Task<bool> RestoreAsync(UserId userId, Guid backupId, CancellationToken ct) => InTransactionAsync(async () =>
    {
        var backup = await _db.Set<TrainingBackup>().AsNoTracking().SingleOrDefaultAsync(b => b.Id == backupId && b.UserId == userId.Value, ct);
        if (backup is null)
        {
            return false;
        }

        await MoveToBackupAsync(userId, ct);
        foreach (var (table, _) in Tables)
        {
// Only the columns the backup has, so one added since gets its default and one dropped since is skipped.
            var columns = (await _db.Database.SqlQueryRaw<string?>("""
                SELECT string_agg(quote_ident(c.column_name), ', ') AS "Value"
                FROM information_schema.columns c, "TrainingBackups" b
                WHERE b."Id" = {0} AND c.table_schema = current_schema() AND c.table_name = {1} AND jsonb_exists(b."Data" -> {1} -> 0, c.column_name)
                """, backupId, table).ToListAsync(ct)).Single();
            if (columns is null)
            {
                continue;
            }

#pragma warning disable EF1002 // The table name comes from the constant list above, the columns from the database's own catalogue.
            await _db.Database.ExecuteSqlRawAsync(
                $"INSERT INTO \"{table}\" ({columns}) SELECT {columns} FROM jsonb_populate_recordset(null::\"{table}\", (SELECT \"Data\" -> '{table}' FROM \"TrainingBackups\" WHERE \"Id\" = {{0}}))",
                [backupId], ct);
#pragma warning restore EF1002
        }

        return true;
    }, ct);

    private async Task<TrainingBackup?> MoveToBackupAsync(UserId userId, CancellationToken ct)
    {
        var data = new JsonObject();
        var rows = 0;
        foreach (var (table, where) in Tables.Reverse())
        {
            // Deleted and copied by the same statement: a row can't be deleted without being in the backup.
            var taken = await RowsAsync(
                $"WITH gone AS (DELETE FROM \"{table}\" t WHERE {where} RETURNING t.*) SELECT coalesce(jsonb_agg(to_jsonb(gone)), '[]')::text AS \"Value\" FROM gone",
                userId, ct);
            rows += taken.Count;
            data[table] = taken;
        }

        if (rows == 0)
        {
            return null;
        }

        var backup = new TrainingBackup { Id = Guid.NewGuid(), UserId = userId.Value, CreatedAtUtc = _time.GetUtcNow(), Data = data.ToJsonString() };
        _db.Add(backup);
        await _db.SaveChangesAsync(ct);
        return backup;
    }

    private async Task<JsonArray> RowsAsync(string sql, UserId userId, CancellationToken ct)
    {
        var json = (await _db.Database.SqlQueryRaw<string>(sql, userId.Value).ToListAsync(ct)).Single();
        return JsonNode.Parse(json)!.AsArray();
    }

    private Task<T> InTransactionAsync<T>(Func<Task<T>> work, CancellationToken ct) =>
        _db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            // A retry starts clean: a backup added by the failed attempt must not be saved twice.
            _db.ChangeTracker.Clear();
            await using var transaction = await _db.Database.BeginTransactionAsync(ct);
            var result = await work();
            await transaction.CommitAsync(ct);
            return result;
        });

    private static TrainingBackupDto Describe(TrainingBackup backup)
    {
        using var document = JsonDocument.Parse(backup.Data);
        var data = document.RootElement;
        // Completions of kind Lift are the same sessions as the programs' own completed days.
        var lifts = data.GetProperty("Workouts").EnumerateArray()
            .Sum(w => Count(w, "CompletedActivities") + Count(w, "ArchivedActivities"));
        var others = data.GetProperty("SessionCompletions").EnumerateArray().Count(c => c.GetProperty("Kind").ToString() != "Lift");
        var plans = data.GetProperty("Workouts").EnumerateArray().Select(w => w.GetProperty("Name").GetString()!).ToList();
        return new TrainingBackupDto(backup.Id, backup.CreatedAtUtc, plans, lifts + others);
    }

    private static int Count(JsonElement row, string column) =>
        row.TryGetProperty(column, out var list) && list.ValueKind == JsonValueKind.Array ? list.GetArrayLength() : 0;
}
