using A2S.Application.Commands.SuggestedPlans;
using A2S.Application.Common;
using A2S.Application.Mobility;
using A2S.Application.Services;
using A2S.Application.SuggestedPlans;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Aggregates.Workout.Cardio;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;
using A2S.Domain.ValueObjects;
using FluentAssertions;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using Xunit;

namespace A2S.Application.Tests.GymPlanFit;

public class CamelotConditioningTests
{
    private static readonly DateOnly Monday = new(2027, 1, 4);
    private static readonly IPlanTemplate Template = new CamelotConditioning();

    private static SuggestedPlanSpec Spec() => Template.Build(new PlanTemplateInputs(new Dictionary<string, decimal?>(), Monday));

    [Fact]
    public void Sixty_one_sets_a_week_spread_over_four_days_that_each_end_with_cardio()
    {
        var days = Spec().Exercises.GroupBy(e => e.AssignedDay).OrderBy(g => g.Key).ToList();

        // The one A2S2 lift is always 5 sets.
        days.Select(g => g.Where(e => e.CardioLane is null).Sum(e => e.ProgressionType == "Linear" ? 5 : e.StartingSets!.Value))
            .Should().Equal(14, 15, 14, 18);
        days.Select(g => g.OrderBy(e => e.OrderInDay).Last().CardioLadder).Should().Equal(
            CardioLadderKind.EasySpin, CardioLadderKind.SpinIntervals, CardioLadderKind.EasySpin, CardioLadderKind.SteadyStairs);
        days.Should().OnlyContain(g => g.Select(e => e.OrderInDay).Order().SequenceEqual(Enumerable.Range(1, g.Count())));
    }

    [Fact]
    public void No_barbell_bench_core_work_at_home_and_the_set_counts_stay_put()
    {
        var spec = Spec();

        spec.Exercises.Should().NotContain(e => e.TemplateName.Contains("Bench Press (Barbell)") || e.TemplateName.Contains("Wheel") || e.TemplateName.Contains("Crunch"));
        spec.Exercises.Where(e => e.ProgressionType == "RepsPerSet").Should().OnlyContain(e => e.StartingSets == e.TargetSets);
        spec.Exercises.Should().OnlyContain(e => e.StartingWeight == null);
        HomeSessionCatalog.Sessions[HomeSessionCatalog.Pelvis].Drills.Select(d => d.Name).Should().Contain(["Reverse crunch", "Long-lever plank"]);
        spec.Phases[^1].To.Should().Be(Monday.AddDays(26 * 7 - 1));
    }

    [Fact]
    public void Every_day_has_something_and_home_sessions_are_the_built_in_ones()
    {
        var schedule = Spec().Schedule;

        schedule.Select(s => s.Day).Distinct().Should().HaveCount(7);
        schedule.Where(s => s.Kind == SessionKind.Mobility).Select(s => s.MobilityRoutine).Should()
            .OnlyContain(r => HomeSessionCatalog.Sessions.ContainsKey(r!)).And.HaveCount(6);
        schedule.Single(s => s.Kind == SessionKind.Cardio).CardioTrack.Should().Be(CardioTrackTemplates.LongRide);
    }

    [Fact]
    public void Preview_describes_the_cardio_in_words()
    {
        var preview = PlanTemplatePreview.Build(Template, Monday, alreadyStarted: false);

        preview.Sessions.Select(s => s.Label).Should().Equal("Lower A", "Upper A", "Lower B", "Upper B");
        preview.Sessions[1].Exercises[^1].Should().BeEquivalentTo(new { Name = "Spinning", Progression = "Cardio (hard lane)" });
        preview.Sessions[1].Exercises[^1].Prescription.Should().Contain("4 × 4 min");
        preview.Sessions[3].Exercises[^1].Prescription.Should().Be("30 min: steady");
        // Lifting plus the cardio it finishes with.
        preview.Sessions.Select(s => s.EstimatedMinutes).Should().Equal(71, 88, 71, 87);
    }

    [Fact]
    public async Task Applies_with_the_long_ride_home_sessions_and_separate_progress_for_spin_and_stairs()
    {
        var joe = new UserId("user_camelot");
        var plans = Substitute.For<ITrainingPlanRepository>();
        var workouts = Substitute.For<IWorkoutRepository>();
        var tracks = Substitute.For<ICardioTrackRepository>();
        var routines = Substitute.For<IMobilityRoutineRepository>();
        var library = Substitute.For<IExerciseLibraryProvider>();
        library.GetByName(Arg.Any<string>()).Returns(ci => new ExerciseTemplate(ci.Arg<string>(), EquipmentType.Dumbbell, RepRange.Common.Medium, 3, "Test", "chest", []));
        routines.ListForUserAsync(joe, Arg.Any<CancellationToken>()).Returns(new List<MobilityRoutine>());
        tracks.ListForUserAsync(joe, Arg.Any<CancellationToken>()).Returns(new List<CardioTrack>());
        TrainingPlan? plan = null;
        Workout? workout = null;
        _ = plans.AddAsync(Arg.Do<TrainingPlan>(p => plan = p), Arg.Any<CancellationToken>());
        _ = workouts.AddAsync(Arg.Do<Workout>(w => workout = w), Arg.Any<CancellationToken>());
        var user = Substitute.For<ICurrentUserService>();
        user.UserId.Returns(joe.Value);
        var clock = new LocalClock(new FakeTimeProvider(new DateTimeOffset(2027, 1, 1, 12, 0, 0, TimeSpan.Zero)));
        var handler = new ApplyPlanTemplateCommandHandler(plans, workouts, Substitute.For<ICardioProtocolRepository>(), routines,
            Substitute.For<IHabitRepository>(), library, Substitute.For<IUnitOfWork>(), user, clock, tracks);

        var result = await handler.Handle(
            new ApplyPlanTemplateCommand(CamelotConditioning.TemplateKey, Monday, new Dictionary<string, decimal?>(), false), CancellationToken.None);

        result.IsSuccess.Should().BeTrue(result.IsFailure ? result.Error : null);
        plan!.StartDate.Should().Be(Monday);
        plan.Schedule.Single(s => s.Kind == SessionKind.Cardio).CardioTrackId.Should().NotBeNull();
        workout!.BlockSequence.Should().Equal(1, 2, 1, 2);
        var cardio = workout.Exercises.Where(e => e.Category == ExerciseCategory.Cardio).OrderBy(e => e.AssignedDay).ToList();
        cardio.Should().HaveCount(4);
    }

    [Fact]
    public void A_home_session_the_person_has_gains_only_the_drills_it_lacks_in_their_place()
    {
        var mine = HomeSessionCatalog.Create(new UserId("user_camelot"), HomeSessionCatalog.Pelvis);
        mine.RemoveDrill("Reverse crunch");

        HomeSessionCatalog.AddMissingDrills(mine).Should().BeTrue();

        mine.Drills.Select(d => d.Name).Should().Equal(HomeSessionCatalog.Sessions[HomeSessionCatalog.Pelvis].Drills.Select(d => d.Name));
        HomeSessionCatalog.AddMissingDrills(mine).Should().BeFalse();
    }
}
