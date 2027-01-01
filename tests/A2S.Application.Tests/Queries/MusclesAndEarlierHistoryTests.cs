using A2S.Application.Common;
using A2S.Application.Queries.GetEarlierHistory;
using A2S.Application.Queries.GetMusclesWorked;
using A2S.Application.Services;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;
using A2S.Domain.Services;
using A2S.Domain.ValueObjects;
using A2S.Tests.Shared.Builders;
using FluentAssertions;
using NSubstitute;
using Xunit;

namespace A2S.Application.Tests.Queries;

public class MusclesAndEarlierHistoryTests
{
    private static readonly UserId Owner = new("ee011111-1111-1111-1111-111111111111");

    private readonly IWorkoutRepository _workouts = Substitute.For<IWorkoutRepository>();
    private readonly ICurrentUserService _user = Substitute.For<ICurrentUserService>();
    private readonly GetMusclesWorkedQueryHandler _muscles;
    private readonly GetEarlierHistoryQueryHandler _earlier;

    public MusclesAndEarlierHistoryTests()
    {
        _user.UserId.Returns(Owner.Value.ToString());
        var library = Substitute.For<IExerciseLibraryProvider>();
        library.GetAllTemplatesAsync(Arg.Any<CancellationToken>()).Returns(new[]
        {
            new ExerciseTemplate("Bench Press (Barbell)", EquipmentType.Barbell, MuscleGroup: "chest", SecondaryMuscleGroups: ["triceps", "shoulders"]),
            new ExerciseTemplate("Cable Fly", EquipmentType.Cable, MuscleGroup: "chest")
        });
        _muscles = new GetMusclesWorkedQueryHandler(_workouts, _user, new DayBudgetCalculator(new VolumeBudgetService(new A2SProgramProvider()), library));
        _earlier = new GetEarlierHistoryQueryHandler(_workouts, _user);
    }

    [Fact]
    public async Task Muscles_ListsTheActivePlansLiftsWithThisWeeksSets()
    {
        var active = Plan(started: true);
        Given(active, active);

        var result = await _muscles.Handle(new GetMusclesWorkedQuery(Today()), CancellationToken.None);

        result.Value.Lifts.Select(l => (l.Name, l.Day, l.Main)).Should().Equal(("Bench Press (Barbell)", 1, "chest"), ("Cable Fly", 1, "chest"));
        result.Value.Lifts[0].Sets.Should().Be(5);
        result.Value.Lifts[0].Helps.Should().Equal("triceps", "shoulders");
        result.Value.Sessions.Should().BeEmpty();
    }

    [Fact]
    public async Task Muscles_CountsDoneSetsFromEveryPlan_HalfForHelpers()
    {
        var old = Plan(started: true);
        LogBench(old, sets: 3);
        old.Deactivate();
        var active = Plan(started: true);
        LogBench(active, sets: 1);
        Given(active, active, old);

        var result = await _muscles.Handle(new GetMusclesWorkedQuery(Today()), CancellationToken.None);

        result.Value.Sessions.Should().HaveCount(2);
        result.Value.Sessions.Sum(s => s.Sets["chest"]).Should().Be(4m);
        result.Value.Sessions.Sum(s => s.Sets["triceps"]).Should().Be(2m);
    }

    [Fact]
    public async Task Muscles_LeavesOutOlderSessions_AndWorksWithoutAnActivePlan()
    {
        var old = Plan(started: true);
        LogBench(old, sets: 3);
        Given(null, old);

        var result = await _muscles.Handle(new GetMusclesWorkedQuery(Today().AddDays(7)), CancellationToken.None);

        result.Value.Lifts.Should().BeEmpty();
        result.Value.Sessions.Should().BeEmpty();
    }

    [Fact]
    public async Task EarlierHistory_LeavesOutTheActivePlanAndEmptyOnes()
    {
        var old = Plan(started: true);
        LogBench(old, sets: 3);
        old.Deactivate();
        var active = Plan(started: true);
        LogBench(active, sets: 1);
        Given(active, active, old, Plan(started: false));

        var result = await _earlier.Handle(new GetEarlierHistoryQuery(), CancellationToken.None);

        result.Value.Should().ContainSingle().Which.WorkoutId.Should().Be(old.Id.Value);
        result.Value[0].CompletedActivities.Should().ContainSingle();
    }

    [Fact]
    public async Task BothNeedASignedInUser()
    {
        _user.UserId.Returns((string?)null);

        (await _muscles.Handle(new GetMusclesWorkedQuery(Today()), CancellationToken.None)).ErrorCode.Should().Be(ErrorCode.Unauthenticated);
        (await _earlier.Handle(new GetEarlierHistoryQuery(), CancellationToken.None)).ErrorCode.Should().Be(ErrorCode.Unauthenticated);
    }

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow);

    private void Given(Workout? active, params Workout[] all)
    {
        _workouts.GetActiveWorkoutAsync(Arg.Any<UserId>(), Arg.Any<CancellationToken>()).Returns(active);
        _workouts.GetAllAsync(Arg.Any<UserId>(), Arg.Any<CancellationToken>()).Returns(all);
    }

    private static Workout Plan(bool started)
    {
        var workout = new WorkoutBuilder().WithUserId(Owner).WithVariant(ProgramVariant.FourDay)
            .WithExercise(e => e.WithName("Bench Press (Barbell)").WithDay(DayNumber.Day1).WithOrder(1).AsLinear())
            .WithExercise(e => e.WithName("Cable Fly").WithDay(DayNumber.Day1).WithOrder(2).WithCategory(ExerciseCategory.Accessory).AsRepsPerSet(startingSets: 3))
            .Build();
        if (started)
        {
            workout.Start();
        }

        return workout;
    }

    private static void LogBench(Workout workout, int sets)
    {
        var weight = Weight.Create(50m, WeightUnit.Kilograms);
        var bench = workout.Exercises.Single(e => e.Name.StartsWith("Bench", StringComparison.Ordinal));
        workout.CompleteDay(DayNumber.Day1,
        [
            new ExercisePerformance(
                bench.Id,
                Enumerable.Range(1, sets).Select(n => new PlannedSet(n, weight, 5)).ToList(),
                Enumerable.Range(1, sets).Select(n => new CompletedSet(n, weight, 5)).ToList(),
                DateTime.UtcNow)
        ]);
    }
}
