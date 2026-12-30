using A2S.Application.Services;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;
using A2S.Domain.ValueObjects;
using FluentAssertions;
using NSubstitute;
using Xunit;

namespace A2S.Application.Tests.Services;

public class ProgramPlanKeeperTests
{
    private static readonly UserId User = new("user");
    private static readonly DateOnly Wednesday = new(2026, 12, 30);

    private readonly ITrainingPlanRepository _plans = Substitute.For<ITrainingPlanRepository>();
    private readonly ILocalClock _clock = Substitute.For<ILocalClock>();
    private readonly ProgramPlanKeeper _keeper;

    public ProgramPlanKeeperTests()
    {
        _clock.Today().Returns(Wednesday);
        _plans.ListForUserAsync(User, Arg.Any<CancellationToken>()).Returns([]);
        _keeper = new ProgramPlanKeeper(_plans, _clock);
    }

    private static Workout Program(ProgramVariant variant) => Workout.Create(User, "Gym", variant,
        [Exercise.CreateWithLinearProgression("Squat", ExerciseCategory.MainLift, EquipmentType.Barbell, DayNumber.Day1, 1, "D04AC939",
            TrainingMax.Create(100, WeightUnit.Kilograms), true, 4)]);

    private TrainingPlan ActivePlan(params ScheduledSession[] schedule)
    {
        var plan = TrainingPlan.Create(User, "Old", Wednesday, schedule, 92);
        _plans.GetActiveForUserAsync(User, Arg.Any<CancellationToken>()).Returns(plan);
        return plan;
    }

    [Fact]
    public async Task Follow_ANewProgram_GetsItsOwnPlan_KeepingTheCardioAndMobilityWeek()
    {
        var old = ActivePlan(ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Upper A"),
            ScheduledSession.Cardio(DayOfWeek.Tuesday, null, "Easy walk"), ScheduledSession.Mobility(DayOfWeek.Sunday, null, "Hips"));
        TrainingPlan? created = null;
        await _plans.AddAsync(Arg.Do<TrainingPlan>(p => created = p), Arg.Any<CancellationToken>());
        var program = Program(ProgramVariant.ThreeDay);

        await _keeper.FollowAsync(program, CancellationToken.None);

        old.IsActive.Should().BeFalse();
        created!.LinkedWorkoutId.Should().Be(program.Id);
        created.IsActive.Should().BeTrue();
        created.Schedule.Select(s => (s.Day, s.Label)).Should().Equal(
            (DayOfWeek.Monday, "Day 1"), (DayOfWeek.Tuesday, "Easy walk"), (DayOfWeek.Wednesday, "Day 2"), (DayOfWeek.Friday, "Day 3"), (DayOfWeek.Sunday, "Hips"));
    }

    [Fact]
    public async Task Follow_AnEarlierProgram_BringsItsOwnPlanBack()
    {
        var current = ActivePlan(ScheduledSession.Cardio(DayOfWeek.Tuesday, null, "Easy walk"));
        var program = Program(ProgramVariant.FourDay);
        var own = TrainingPlan.Create(User, "Earlier", Wednesday, [ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Lower A")], 92);
        own.LinkWorkout(program.Id);
        own.Deactivate();
        _plans.ListForUserAsync(User, Arg.Any<CancellationToken>()).Returns([own]);
        _plans.GetByIdAsync(own.Id, Arg.Any<CancellationToken>()).Returns(own);

        await _keeper.FollowAsync(program, CancellationToken.None);

        own.IsActive.Should().BeTrue();
        current.IsActive.Should().BeFalse();
        await _plans.DidNotReceive().AddAsync(Arg.Any<TrainingPlan>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Release_StopsOnlyThatProgramsPlan()
    {
        var program = Program(ProgramVariant.TwoDay);
        var plan = ActivePlan(ScheduledSession.Cardio(DayOfWeek.Tuesday, null, "Easy walk"));

        await _keeper.ReleaseAsync(program, CancellationToken.None);
        plan.IsActive.Should().BeTrue();

        plan.LinkWorkout(program.Id);
        await _keeper.ReleaseAsync(program, CancellationToken.None);
        plan.IsActive.Should().BeFalse();
    }
}
