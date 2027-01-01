using System.Text.Json;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Habits;
using A2S.Domain.Aggregates.HevySync;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.ValueObjects;
using A2S.Infrastructure.Persistence;
using A2S.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace A2S.Infrastructure.Tests.Services;

/// <summary>Start fresh against the real schema: a wipe empties one person's training data, a restore puts every row back as it was.</summary>
[Collection("Database")]
public class TrainingDataVaultTests : IAsyncLifetime
{
    private static readonly DateOnly Day = new(2026, 12, 28);
    private static readonly DateTimeOffset At = new(2026, 12, 28, 9, 0, 0, TimeSpan.Zero);
    private static readonly UserId Me = new("me");
    private static readonly UserId Other = new("other");

    private readonly DatabaseFixture _fixture;
    private A2SDbContext _db = null!;

    public TrainingDataVaultTests(DatabaseFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        _db = await MigratedDatabase.CreateAsync(_fixture, "vault");
        await SeedAsync(Me);
        await SeedAsync(Other);
    }

    public async Task DisposeAsync()
    {
        await _db.Database.EnsureDeletedAsync();
        await _db.DisposeAsync();
    }

    private TrainingDataVault Vault => new(_db, TimeProvider.System);

    private async Task SeedAsync(UserId user)
    {
        var squat = Exercise.CreateWithLinearProgression("Squat (Barbell)", ExerciseCategory.MainLift, EquipmentType.Barbell, DayNumber.Day1, 1,
            "D04AC939", TrainingMax.Create(102.5m, WeightUnit.Kilograms), true, 4);
        var workout = Workout.Create(user, "Old plan", ProgramVariant.FourDay, [squat], [1, 2]);
        workout.Start();
        var routine = MobilityRoutine.Create(user, "Hips", 10, [new MobilityDrill("Couch stretch", 2, DrillDose.Seconds(45), SideBias.Left, "Squeeze", null, true)]);
        var plan = TrainingPlan.Create(user, "Old plan", Day, [ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Lower A"),
            ScheduledSession.Mobility(DayOfWeek.Tuesday, routine.Id, "Hips")]);
        plan.LinkWorkout(workout.Id);
        plan.CompleteSession(Day, SessionKind.Mobility, CompletionSource.Manual, mobility: routine.Id, drillTicks: [true], recordedAt: At);
        var habit = HabitDefinition.Create(user, "Water", HabitType.Counter, 6, 4, "bottles", 0, null, null);
        var check = MobilityCheck.Create(user, Day);
        check.Record(13.5m, new SidePair(3, 2), default, default, null);
        _db.AddRange(workout, routine, plan, habit, check,
            CardioTrackTemplates.Create(CardioTrackTemplates.WalkBuilder, user, Day),
            HabitLog.Create(habit.Id, user, Day, 3, At),
            HevyLink.Create(user, HevyLinkKind.Routine, "plan:x", "r1", At),
            HevyLink.Create(user, HevyLinkKind.Template, "drill:couch", "t1", At));
        await _db.SaveChangesAsync();
        await AddOldWeighInAsync(user, Day);
        _db.ChangeTracker.Clear();
    }

    /// <summary>A weigh-in from before body weight left the app: nothing maps the table, the rows are still there.</summary>
    private Task AddOldWeighInAsync(UserId user, DateOnly date) => _db.Database.ExecuteSqlAsync(
        $"""INSERT INTO "BodyWeightEntries" ("Id", "UserId", "Date", "Kg", "RecordedAtUtc") VALUES ({Guid.NewGuid()}, {user.Value}, {date}, 92.45, {At})""");

    private async Task<string> DataAsync(UserId user)
    {
        using var export = JsonDocument.Parse(await Vault.ExportAsync(user, CancellationToken.None));
        return export.RootElement.GetProperty("data").GetRawText();
    }

    [Fact]
    public async Task Wipe_EmptiesOnlyMyTrainingData_AndKeepsMyHabitsAndHevyExercises()
    {
        var others = await DataAsync(Other);

        var backup = await Vault.WipeAsync(Me, CancellationToken.None);

        backup!.Plans.Should().Equal("Old plan");
        backup.Sessions.Should().Be(1);
        using var mine = JsonDocument.Parse(await DataAsync(Me));
        foreach (var table in mine.RootElement.EnumerateObject())
        {
            table.Value.GetArrayLength().Should().Be(table.Name == "Habits" ? 1 : 0, table.Name);
        }

        (await _db.HevyLinks.Where(l => l.UserId == Me).Select(l => l.LocalKey).ToListAsync()).Should().Equal("drill:couch");
        (await DataAsync(Other)).Should().Be(others);
    }

    [Fact]
    public async Task Restore_PutsEveryRowBackAsItWas_AndBacksUpWhatItReplaced()
    {
        var before = await DataAsync(Me);
        var backup = await Vault.WipeAsync(Me, CancellationToken.None);
        await AddOldWeighInAsync(Me, Day.AddDays(1));

        (await Vault.RestoreAsync(Me, backup!.Id, CancellationToken.None)).Should().BeTrue();

        (await DataAsync(Me)).Should().Be(before);
        (await _db.Workouts.Include(w => w.Exercises).ThenInclude(e => e.Progression).SingleAsync(w => w.UserId == Me)).Exercises.Should().ContainSingle();
        (await Vault.ListBackupsAsync(Me, CancellationToken.None)).Should().HaveCount(2);
    }

    [Fact]
    public async Task Restore_OfSomeoneElsesBackup_DoesNothing()
    {
        var theirs = await Vault.WipeAsync(Other, CancellationToken.None);
        var before = await DataAsync(Me);

        (await Vault.RestoreAsync(Me, theirs!.Id, CancellationToken.None)).Should().BeFalse();

        (await DataAsync(Me)).Should().Be(before);
        (await Vault.ListBackupsAsync(Me, CancellationToken.None)).Should().BeEmpty();
    }

    [Fact]
    public async Task Wipe_WithNothingToWipe_MakesNoBackup()
    {
        (await Vault.WipeAsync(new UserId("new"), CancellationToken.None)).Should().BeNull();
        (await Vault.ListBackupsAsync(new UserId("new"), CancellationToken.None)).Should().BeEmpty();
    }

    /// <summary>A new table has to be put in one of the two lists, or a wipe would quietly miss it.</summary>
    [Fact]
    public void EveryTable_IsEitherWipedOrKept()
    {
        var tables = _db.Model.GetEntityTypes().Select(e => e.GetTableName()).Where(t => t is not null).Distinct().Append("BodyWeightEntries");

        TrainingDataVault.Tables.Select(t => t.Table).Concat(TrainingDataVault.Kept).Should().BeEquivalentTo(tables);
    }
}
