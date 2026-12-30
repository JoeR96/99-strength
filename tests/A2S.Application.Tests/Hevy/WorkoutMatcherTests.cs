using A2S.Application.Hevy;
using A2S.Application.Interfaces.Hevy;
using A2S.Domain.Aggregates.HevySync;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using FluentAssertions;
using Microsoft.Extensions.Time.Testing;

namespace A2S.Application.Tests.Hevy;

/// <summary>
/// Which workouts belong to the plan, which session they complete, and review focus 2: BST ends on 25 Oct 2026, so a workout started at 23:30Z on
/// Friday 23 Oct is 00:30 local on Saturday 24 Oct and belongs to Saturday's session, not Friday's.
/// </summary>
public class WorkoutMatcherTests
{
    private static readonly UserId Joe = new("user_joe");
    private static readonly CardioProtocolId FourByFour = new(Guid.Parse("c4c4c4c4-0000-0000-0000-000000000001"));
    private static readonly MobilityRoutineId MobilityB = new(Guid.Parse("0b0b0b0b-0000-0000-0000-000000000001"));
    private static readonly LocalClock Clock = new(new FakeTimeProvider(new DateTimeOffset(2026, 11, 1, 0, 0, 0, TimeSpan.Zero)));

    private readonly TrainingPlan _plan;

    public WorkoutMatcherTests()
    {
        // Plan starts Monday 19 Oct 2026 (BST ends 25 Oct 2026 at 01:00 UTC).
        _plan = TrainingPlan.Create(Joe, "Cut to 85", new DateOnly(2026, 10, 19),
        [
            ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Upper A"),
            ScheduledSession.Lift(DayOfWeek.Tuesday, DayNumber.Day2, "Lower A"),
            ScheduledSession.Cardio(DayOfWeek.Wednesday, FourByFour, "Norwegian 4×4"),
            ScheduledSession.Mobility(DayOfWeek.Wednesday, MobilityB, "Mobility B"),
            ScheduledSession.Lift(DayOfWeek.Friday, DayNumber.Day4, "Lower B"),
            ScheduledSession.Cardio(DayOfWeek.Saturday, null, "C25K run or LISS"),
            ScheduledSession.Rest(DayOfWeek.Sunday)
        ], 95m);
    }

    private string Marked(string rest) => $"{HevyLocalKeys.PlanMarker(_plan.Id)} · {rest}";

    private static HevyWorkout Workout(string title, DateTimeOffset start, string? routineId = null, params string[] templateIds) => new()
    {
        Id = "w-1",
        Title = title,
        RoutineId = routineId,
        StartTime = start,
        EndTime = start.AddMinutes(45),
        Exercises = templateIds.Select((id, i) => new HevyWorkoutExercise { Index = i, ExerciseTemplateId = id, Sets = [new HevyWorkoutSet { Reps = 5 }] }).ToList()
    };

    private MatchResult Match(HevyWorkout workout, params HevyLink[] routineLinks) =>
        WorkoutMatcher.Match(workout, _plan, routineLinks, Clock);

    [Fact]
    public void ReviewFocus2_LateFridayNightInBst_IsSaturdayLocally()
    {
        // 23:30Z on Friday 23 Oct 2026 is 00:30 BST on Saturday 24 Oct.
        var run = Workout(Marked("C25K run or LISS"), new DateTimeOffset(2026, 10, 23, 23, 30, 0, TimeSpan.Zero), null, "T-4x4");

        var matched = Match(run).Should().BeOfType<MatchResult.Matched>().Subject;

        matched.Date.Should().Be(new DateOnly(2026, 10, 24));
        matched.Session.Label.Should().Be("C25K run or LISS");
    }

    [Fact]
    public void RoutineLink_WinsOverTheTitle_EvenOnAnotherDay()
    {
        var key = HevyLocalKeys.LiftRoutine(_plan.Id, new DateOnly(2026, 10, 19), DayNumber.Day1);
        var link = HevyLink.Create(Joe, HevyLinkKind.Routine, key, "routine-upper-a", DateTimeOffset.UtcNow);
        // Done on Tuesday (Lower A's day) from the Upper A routine, titled unhelpfully.
        var workout = Workout("Lower A", new DateTimeOffset(2026, 10, 20, 18, 0, 0, TimeSpan.Zero), "routine-upper-a", "79D0BB3A");

        var matched = Match(workout, link).Should().BeOfType<MatchResult.Matched>().Subject;

        matched.Session.LiftDay.Should().Be(DayNumber.Day1);
        matched.Date.Should().Be(new DateOnly(2026, 10, 20));
        matched.How.Should().Be("routine");
    }

    [Fact]
    public void Marker_NamesTheSession_OnAnyDay_InAnyCase()
    {
        // Thursday has nothing scheduled; the plan runs in order, so Lower B still counts.
        var workout = Workout(Marked("W2 lower b").ToLowerInvariant(), new DateTimeOffset(2026, 10, 22, 18, 0, 0, TimeSpan.Zero));

        var matched = Match(workout).Should().BeOfType<MatchResult.Matched>().Subject;

        matched.Session.LiftDay.Should().Be(DayNumber.Day4);
        matched.How.Should().Be("title");
    }

    [Theory]
    [InlineData("Upper A")]
    [InlineData("Cut to 85 · W1 Upper A")]
    [InlineData("99-ZZZZZ · W1 Upper A")]
    [InlineData("")]
    public void TheirOwnWorkout_IsNotFromThePlan_WhateverItLooksLike(string title)
    {
        // Monday, Upper A's day.
        var workout = Workout(title, new DateTimeOffset(2026, 10, 19, 18, 0, 0, TimeSpan.Zero), "their-own-routine", "79D0BB3A");

        Match(workout).Should().BeOfType<MatchResult.NotFromPlan>();
    }

    [Fact]
    public void AnotherPlansRoutineAndMarker_AreNotThisPlans()
    {
        var other = new TrainingPlanId(Guid.Parse("00000000-0000-0000-0000-000000000000"));
        var link = HevyLink.Create(Joe, HevyLinkKind.Routine, HevyLocalKeys.LiftRoutine(other, new DateOnly(2026, 10, 19), DayNumber.Day1), "routine-x", DateTimeOffset.UtcNow);
        var workout = Workout($"{HevyLocalKeys.PlanMarker(other)} · W1 Upper A", new DateTimeOffset(2026, 10, 19, 18, 0, 0, TimeSpan.Zero), "routine-x");

        Match(workout, link).Should().BeOfType<MatchResult.NotFromPlan>();
    }

    [Fact]
    public void MarkedButTheSessionIsGone_IsUnmatched()
    {
        var workout = Workout(Marked("W1 Arms"), new DateTimeOffset(2026, 10, 19, 18, 0, 0, TimeSpan.Zero));

        Match(workout).Should().BeOfType<MatchResult.Unmatched>().Which.Reason.Should().Be("its session is no longer in the plan");
    }

    [Fact]
    public void BeforeThePlanStarted_IsUnmatched()
    {
        var workout = Workout(Marked("W1 Upper A"), new DateTimeOffset(2026, 10, 12, 18, 0, 0, TimeSpan.Zero));

        Match(workout).Should().BeOfType<MatchResult.Unmatched>().Which.Reason.Should().Be("before the plan started");
    }

    [Fact]
    public void TheMarker_IsStableAndItsOwnWord()
    {
        HevyLocalKeys.PlanMarker(_plan.Id).Should().MatchRegex("^99-[A-Z2-9]{4}$").And.Be(HevyLocalKeys.PlanMarker(_plan.Id));
        HevyLocalKeys.HasPlanMarker(HevyLocalKeys.PlanMarker(_plan.Id) + "X", _plan.Id).Should().BeFalse();
    }
}
