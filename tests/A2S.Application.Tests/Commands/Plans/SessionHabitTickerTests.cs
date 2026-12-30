using A2S.Application.Commands.Plans;
using A2S.Application.Common;
using A2S.Application.Habits;
using A2S.Domain.Aggregates.Habits;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;
using FluentAssertions;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using Xunit;

namespace A2S.Application.Tests.Commands.Plans;

public class SessionHabitTickerTests
{
    private static readonly UserId Joe = new("user_habit_ticker_0001");
    private static readonly DateTimeOffset Now = new(2026, 11, 17, 18, 30, 0, TimeSpan.Zero);
    private static readonly DateOnly Mon16Nov = new(2026, 11, 16);

    private readonly ITrainingPlanRepository _plans = Substitute.For<ITrainingPlanRepository>();
    private readonly IHabitRepository _habits = Substitute.For<IHabitRepository>();
    private readonly Dictionary<(HabitId, DateOnly), HabitLog> _logs = [];
    private readonly HabitDefinition _workout = HabitDefinition.Create(Joe, "Workout", HabitType.Checkbox, 1, 1, null, 1);
    private readonly HabitDefinition _mobility = HabitDefinition.Create(Joe, "Mobility", HabitType.Checkbox, 1, 1, null, 2);
    private readonly TrainingPlan _plan = TrainingPlan.Create(Joe, "Plan", Mon16Nov,
        [ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Upper A"), ScheduledSession.Rest(DayOfWeek.Sunday)], 95m);
    private readonly CompleteSessionCommandHandler _complete;
    private readonly UndoSessionCompletionCommandHandler _undo;

    public SessionHabitTickerTests()
    {
        var currentUser = Substitute.For<ICurrentUserService>();
        currentUser.UserId.Returns(Joe.Value);
        _plans.GetByIdAsync(_plan.Id, Arg.Any<CancellationToken>()).Returns(_plan);
        GivenHabits(_workout, _mobility);
        _habits.GetLogAsync(Arg.Any<HabitId>(), Arg.Any<DateOnly>(), Arg.Any<CancellationToken>())
            .Returns(call => _logs.GetValueOrDefault((call.Arg<HabitId>(), call.Arg<DateOnly>())));
        _habits.AddLogAsync(Arg.Do<HabitLog>(l => _logs[(l.HabitId, l.Date)] = l), Arg.Any<CancellationToken>());

        var clock = new LocalClock(new FakeTimeProvider(Now));
        var unitOfWork = Substitute.For<IUnitOfWork>();
        var ticker = new SessionHabitTicker(_habits);
        _complete = new CompleteSessionCommandHandler(_plans, unitOfWork, currentUser, clock, Substitute.For<ICardioProtocolRepository>(), habitTicker: ticker);
        _undo = new UndoSessionCompletionCommandHandler(_plans, unitOfWork, currentUser, ticker, clock);
    }

    private void GivenHabits(params HabitDefinition[] habits) =>
        _habits.ListForUserAsync(Joe, false, Arg.Any<CancellationToken>()).Returns(habits);

    private async Task<Guid> Complete(SessionKind kind, DayNumber? day = null, string? hevyId = null)
    {
        var result = await _complete.Handle(new CompleteSessionCommand(_plan.Id.Value, Mon16Nov, kind, LiftDay: day, HevyWorkoutId: hevyId), CancellationToken.None);
        result.IsSuccess.Should().BeTrue();
        return result.Value.Id;
    }

    [Fact]
    public async Task ALift_TicksWorkout_OnTheSessionsDate()
    {
        await Complete(SessionKind.Lift, DayNumber.Day1, "hevy-1");

        _logs.Should().ContainSingle();
        _logs[(_workout.Id, Mon16Nov)].Value.Should().Be(1);
    }

    [Fact]
    public async Task AHomeRoutine_TicksMobility()
    {
        await Complete(SessionKind.Mobility);

        _logs.Should().ContainSingle();
        _logs[(_mobility.Id, Mon16Nov)].Value.Should().Be(1);
    }

    [Fact]
    public async Task Cardio_TicksNeither()
    {
        await Complete(SessionKind.Cardio);

        _logs.Should().BeEmpty();
    }

    [Fact]
    public async Task ReplayingACompletion_LeavesAnUntickedHabitAlone()
    {
        await Complete(SessionKind.Lift, DayNumber.Day1);
        _logs[(_workout.Id, Mon16Nov)].SetValue(0, Now);

        await Complete(SessionKind.Lift, DayNumber.Day1);

        _logs[(_workout.Id, Mon16Nov)].Value.Should().Be(0);
    }

    [Fact]
    public async Task Undo_Unticks_OnlyWithTheDaysLastSession()
    {
        var first = await Complete(SessionKind.Lift, DayNumber.Day1);
        var second = await Complete(SessionKind.Lift, DayNumber.Day2);

        await _undo.Handle(new UndoSessionCompletionCommand(_plan.Id.Value, first), CancellationToken.None);
        _logs[(_workout.Id, Mon16Nov)].Value.Should().Be(1);

        await _undo.Handle(new UndoSessionCompletionCommand(_plan.Id.Value, second), CancellationToken.None);
        _logs[(_workout.Id, Mon16Nov)].Value.Should().Be(0);
    }

    [Fact]
    public async Task WithoutTheHabit_NothingIsLogged()
    {
        GivenHabits(HabitDefinition.Create(Joe, "Walks", HabitType.Counter, 2, 1, null, 1));

        await Complete(SessionKind.Lift, DayNumber.Day1);

        _logs.Should().BeEmpty();
    }
}
