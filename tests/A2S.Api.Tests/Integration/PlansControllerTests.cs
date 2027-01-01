using System.Net;
using System.Net.Http.Json;
using A2S.Api.Contracts.Requests;
using A2S.Application.Commands.Cardio;
using A2S.Application.Commands.Mobility;
using A2S.Application.Commands.Plans;
using A2S.Application.DTOs;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Enums;
using A2S.Domain.Services;
using A2S.Tests.Shared;
using FluentAssertions;

namespace A2S.Api.Tests.Integration;

/// <summary>
/// The plan API end to end: create → today → complete → today shows Done; a plan is invisible to
/// other users; anonymous calls are refused. Needs the TrainingPlans/SessionCompletions/CardioProtocols/
/// MobilityRoutines migration the integrator generates.
/// </summary>
[Collection("Integration")]
public class PlansControllerTests
{
    // Far enough ahead that these dates stay "planned" whenever the suite runs.
    private static readonly DateOnly Wed2Jan2030 = new(2030, 1, 2);
    private static readonly DateOnly Mon7Jan2030 = new(2030, 1, 7);
    private static readonly DateOnly Wed9Jan2030 = new(2030, 1, 9);

    private readonly TestWebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;

    public PlansControllerTests(TestWebApplicationFactory<Program> factory)
    {
        _factory = factory;
        _anonymous = factory.CreateClient();
    }

    private static CreateTrainingPlanCommand CreatePlanBody() => new(
        "Cut to 85 — Nov 2026",
        Wed2Jan2030,
        [
            new ScheduledSessionDto(DayOfWeek.Monday, SessionKind.Lift, DayNumber.Day1, null, null, "Upper A"),
            new ScheduledSessionDto(DayOfWeek.Tuesday, SessionKind.Lift, DayNumber.Day2, null, null, "Lower A"),
            new ScheduledSessionDto(DayOfWeek.Wednesday, SessionKind.Cardio, null, null, null, "Norwegian 4×4"),
            new ScheduledSessionDto(DayOfWeek.Wednesday, SessionKind.Mobility, null, null, null, "Mobility B"),
            new ScheduledSessionDto(DayOfWeek.Sunday, SessionKind.Rest, null, null, null, "Rest")
        ],
        95m);

    private async Task<TrainingPlanDto> CreatePlanAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/v1/plans", CreatePlanBody());
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await response.Content.ReadFromJsonAsync<TrainingPlanDto>())!;
    }

    [Fact]
    public async Task Create_SnapsStartToTheComingMondayAndBecomesActive()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var plan = await CreatePlanAsync(client);
        var active = await client.GetFromJsonAsync<TrainingPlanDto>("/api/v1/plans/active");

        plan.StartDate.Should().Be(Mon7Jan2030);
        plan.IsActive.Should().BeTrue();
        plan.Schedule.Should().HaveCount(5);
        active!.Id.Should().Be(plan.Id);
    }

    [Fact]
    public async Task CreateThenToday_CompleteThenTodayShowsDone()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);

        var before = await client.GetFromJsonAsync<TodayDto>($"/api/v1/plans/today?date={Mon7Jan2030:yyyy-MM-dd}");
        var complete = await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/completions",
            new CompleteSessionRequest(Mon7Jan2030, SessionKind.Lift, LiftDay: DayNumber.Day1));
        var after = await client.GetFromJsonAsync<TodayDto>($"/api/v1/plans/today?date={Mon7Jan2030:yyyy-MM-dd}");

        before!.Date.Should().Be(Mon7Jan2030);
        before.Sessions.Should().ContainSingle().Which.Status.Should().Be(SessionStatus.Planned);
        before.Week.LiftsPlanned.Should().Be(2);
        before.Week.LiftsDone.Should().Be(0);

        complete.StatusCode.Should().Be(HttpStatusCode.OK);
        var completion = await complete.Content.ReadFromJsonAsync<SessionCompletionDto>();
        completion!.Source.Should().Be(CompletionSource.Manual);

        after!.Sessions.Should().ContainSingle().Which.Status.Should().Be(SessionStatus.Done);
        after.Sessions[0].CompletionId.Should().Be(completion.Id);
        after.Week.LiftsDone.Should().Be(1);
    }

    [Fact]
    public async Task CompleteTwiceWithTheSameHevyId_ReturnsTheSameCompletion()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);
        var body = new CompleteSessionRequest(Mon7Jan2030, SessionKind.Lift, LiftDay: DayNumber.Day1, HevyWorkoutId: "hevy-abc");

        var first = await (await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/completions", body)).Content.ReadFromJsonAsync<SessionCompletionDto>();
        var second = await (await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/completions", body)).Content.ReadFromJsonAsync<SessionCompletionDto>();
        var active = await client.GetFromJsonAsync<TrainingPlanDto>("/api/v1/plans/active");

        second!.Id.Should().Be(first!.Id);
        active!.Completions.Should().ContainSingle();
    }

    [Fact]
    public async Task WednesdayToday_ReturnsBothSessions_AndUndoClearsADoneOne()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);
        var completion = await (await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/completions",
            new CompleteSessionRequest(Wed9Jan2030, SessionKind.Cardio, Cardio: new CardioLogDto(2580, 160, 8, null, "Hills"))))
            .Content.ReadFromJsonAsync<SessionCompletionDto>();

        var today = await client.GetFromJsonAsync<TodayDto>($"/api/v1/plans/today?date={Wed9Jan2030:yyyy-MM-dd}");
        var undo = await client.DeleteAsync($"/api/v1/plans/{plan.Id}/completions/{completion!.Id}");
        var afterUndo = await client.GetFromJsonAsync<TodayDto>($"/api/v1/plans/today?date={Wed9Jan2030:yyyy-MM-dd}");

        today!.Sessions.Select(s => s.Status).Should().Equal(SessionStatus.Done, SessionStatus.Planned);
        undo.StatusCode.Should().Be(HttpStatusCode.NoContent);
        afterUndo!.Sessions.Select(s => s.Status).Should().Equal(SessionStatus.Planned, SessionStatus.Planned);
    }

    [Fact]
    public async Task PausePhase_MarksSessionsPaused_AndWeeklyGoalsExcludeThem()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);

        var phase = await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/phases",
            new AddPhaseRequest(PhaseType.Pause, Wed9Jan2030, new DateOnly(2030, 1, 13), "Away"));
        var today = await client.GetFromJsonAsync<TodayDto>($"/api/v1/plans/today?date={Wed9Jan2030:yyyy-MM-dd}");
        var goals = await client.GetFromJsonAsync<WeeklyGoalsDto>($"/api/v1/plans/weekly-goals?date={Wed9Jan2030:yyyy-MM-dd}");
        var calendar = await client.GetFromJsonAsync<List<PlanDayDto>>("/api/v1/plans/calendar?year=2030&month=1");

        phase.StatusCode.Should().Be(HttpStatusCode.OK);
        today!.Phase.Should().Be(PhaseType.Pause);
        today.Sessions.Should().AllSatisfy(s => s.Status.Should().Be(SessionStatus.Paused));
        goals!.WeekStart.Should().Be(Mon7Jan2030);
        goals.LiftsPlanned.Should().Be(2);
        goals.CardioPlanned.Should().Be(0);
        goals.MobilityPlanned.Should().Be(0);
        calendar.Should().HaveCount(31);
    }

    [Fact]
    public async Task Upcoming_ReturnsTheNextDaysFromTheGivenDate()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        await CreatePlanAsync(client);

        var days = await client.GetFromJsonAsync<List<UpcomingDayDto>>($"/api/v1/plans/upcoming?from={Mon7Jan2030:yyyy-MM-dd}&days=3");
        var invalid = await client.GetAsync("/api/v1/plans/upcoming?days=40");

        days!.Select(d => d.Date).Should().Equal(Mon7Jan2030, Mon7Jan2030.AddDays(1), Wed9Jan2030);
        days[0].Sessions.Should().ContainSingle().Which.Label.Should().Be("Upper A");
        days[2].Sessions.Select(s => s.Kind).Should().Equal(SessionKind.Cardio, SessionKind.Mobility);
        days.Should().AllSatisfy(d => d.Lifts.Should().BeEmpty("this plan has no linked workout"));
        invalid.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Upcoming_WithoutAPlan_IsNotFound()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var response = await client.GetAsync("/api/v1/plans/upcoming");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task CheckpointsAndAllowances_RoundTrip()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);

        var checkpoint = await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/checkpoints", new AddCheckpointRequest(new DateOnly(2030, 2, 4), 92m, "4 weeks"));
        var allowance = await client.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/allowances", new UseAllowanceRequest(Wed9Jan2030, AllowanceKind.FlexibleMeal));
        var goals = await client.GetFromJsonAsync<WeeklyGoalsDto>($"/api/v1/plans/weekly-goals?date={Wed9Jan2030:yyyy-MM-dd}");
        var removeAllowance = await client.DeleteAsync($"/api/v1/plans/{plan.Id}/allowances?date={Wed9Jan2030:yyyy-MM-dd}&kind={(int)AllowanceKind.FlexibleMeal}");
        var removeCheckpoint = await client.DeleteAsync($"/api/v1/plans/{plan.Id}/checkpoints/2030-02-04");
        var active = await client.GetFromJsonAsync<TrainingPlanDto>("/api/v1/plans/active");

        checkpoint.StatusCode.Should().Be(HttpStatusCode.OK);
        (await checkpoint.Content.ReadFromJsonAsync<TrainingPlanDto>())!.Checkpoints.Should().ContainSingle().Which.TargetKg.Should().Be(92m);
        allowance.StatusCode.Should().Be(HttpStatusCode.OK);
        goals!.FlexibleMealsUsed.Should().Be(1);
        goals.FlexibleMealsAllowed.Should().Be(1);
        removeAllowance.StatusCode.Should().Be(HttpStatusCode.NoContent);
        removeCheckpoint.StatusCode.Should().Be(HttpStatusCode.NoContent);
        active!.Checkpoints.Should().BeEmpty();
        active.AllowanceUses.Should().BeEmpty();
    }

    [Fact]
    public async Task Rename_ChangesTheName_TrimmedAndPersisted()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);

        var response = await client.PutAsJsonAsync($"/api/v1/plans/{plan.Id}/name", new RenamePlanRequest("  Lumbridge Lard Shed "));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadFromJsonAsync<TrainingPlanDto>())!.Name.Should().Be("Lumbridge Lard Shed");
        (await client.GetFromJsonAsync<TrainingPlanDto>("/api/v1/plans/active"))!.Name.Should().Be("Lumbridge Lard Shed");
    }

    [Fact]
    public async Task Rename_WithABlankName_IsABadRequest()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(client);

        var response = await client.PutAsJsonAsync($"/api/v1/plans/{plan.Id}/name", new RenamePlanRequest("   "));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await client.GetFromJsonAsync<TrainingPlanDto>("/api/v1/plans/active"))!.Name.Should().Be(plan.Name);
    }

    [Fact]
    public async Task Rename_AnotherUsersPlan_IsNotFound_AndUnchanged()
    {
        var ownerId = $"user_{Guid.NewGuid():N}";
        var plan = await CreatePlanAsync(_factory.CreateAuthenticatedClient(ownerId));
        var intruder = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var response = await intruder.PutAsJsonAsync($"/api/v1/plans/{plan.Id}/name", new RenamePlanRequest("Mine now"));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await _factory.CreateAuthenticatedClient(ownerId).GetFromJsonAsync<TrainingPlanDto>("/api/v1/plans/active"))!.Name.Should().Be(plan.Name);
    }

    [Fact]
    public async Task OtherUsersPlan_IsNotFound()
    {
        var owner = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await CreatePlanAsync(owner);
        var intruder = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var complete = await intruder.PostAsJsonAsync($"/api/v1/plans/{plan.Id}/completions",
            new CompleteSessionRequest(Mon7Jan2030, SessionKind.Lift, LiftDay: DayNumber.Day1));
        var active = await intruder.GetAsync("/api/v1/plans/active");
        var today = await intruder.GetAsync("/api/v1/plans/today");

        complete.StatusCode.Should().Be(HttpStatusCode.NotFound);
        active.StatusCode.Should().Be(HttpStatusCode.NotFound);
        today.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task WithoutAuth_IsUnauthorized()
    {
        var active = await _anonymous.GetAsync("/api/v1/plans/active");
        var create = await _anonymous.PostAsJsonAsync("/api/v1/plans", CreatePlanBody());
        var cardio = await _anonymous.GetAsync("/api/v1/cardio-protocols");
        var mobility = await _anonymous.GetAsync("/api/v1/mobility-routines");

        active.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        create.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        cardio.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        mobility.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task CardioProtocols_CreateAdvanceAndList()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var created = await client.PostAsJsonAsync("/api/v1/cardio-protocols", new CreateCardioProtocolCommand(CardioProtocolKind.CouchToFiveK, WeekIndex: 1));
        var protocol = await created.Content.ReadFromJsonAsync<CardioProtocolDto>();
        var repeat = await client.PutAsJsonAsync($"/api/v1/cardio-protocols/{protocol!.Id}/repeat-week", new SetRepeatWeekRequest(true));
        var advanced = await (await client.PostAsync($"/api/v1/cardio-protocols/{protocol.Id}/advance", null)).Content.ReadFromJsonAsync<CardioProtocolDto>();
        var badLiss = await client.PostAsJsonAsync("/api/v1/cardio-protocols", new CreateCardioProtocolCommand(CardioProtocolKind.Liss, Minutes: 45));
        var list = await client.GetFromJsonAsync<List<CardioProtocolDto>>("/api/v1/cardio-protocols");

        created.StatusCode.Should().Be(HttpStatusCode.Created);
        protocol.Intervals.Should().HaveCount(18);
        repeat.StatusCode.Should().Be(HttpStatusCode.OK);
        advanced!.WeekIndex.Should().Be(1);
        advanced.RepeatWeek.Should().BeFalse();
        badLiss.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        list.Should().ContainSingle().Which.Id.Should().Be(protocol.Id);
    }

    [Fact]
    public async Task MobilityRoutines_CreateReplaceDrillsAndList()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var drills = new List<MobilityDrillDto>
        {
            new("90/90 breathing", 2, new DrillDoseDto(DoseUnit.Breaths, 5), SideBias.None, null, "Back-to-wall breathing", false),
            new("Open books", 2, new DrillDoseDto(DoseUnit.Reps, 5), SideBias.Left, null, "Side-on wall rotation", true)
        };

        var created = await client.PostAsJsonAsync("/api/v1/mobility-routines", new CreateMobilityRoutineCommand("Mobility A", 10, drills));
        var routine = await created.Content.ReadFromJsonAsync<MobilityRoutineDto>();
        var replaced = await client.PutAsJsonAsync($"/api/v1/mobility-routines/{routine!.Id}/drills",
            new ReplaceDrillsRequest([new MobilityDrillDto("Bird dog", 3, new DrillDoseDto(DoseUnit.Reps, 5), SideBias.Right, null, null, true)]));
        var list = await client.GetFromJsonAsync<List<MobilityRoutineDto>>("/api/v1/mobility-routines");

        created.StatusCode.Should().Be(HttpStatusCode.Created);
        routine.Drills.Should().HaveCount(2);
        replaced.StatusCode.Should().Be(HttpStatusCode.OK);
        list.Should().ContainSingle().Which.Drills.Should().ContainSingle().Which.Name.Should().Be("Bird dog");
    }

    [Fact]
    public async Task MobilityLevels_FeedbackStepsUp_ThenUndoAndHoldIncrease()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var range = new DoseRangeDto(15, 30, 5);
        var ladder = new MobilityDrillDto("Reverse plank ladder", 3, new DrillDoseDto(DoseUnit.Seconds, 15), SideBias.None, null, null, false,
        [
            new DrillLevelDto("Level 1", "Reverse tabletop, knees bent", 3, new DrillDoseDto(DoseUnit.Seconds, 15), range, null),
            new DrillLevelDto("Level 2", "Hands on a bench, straight legs", 3, new DrillDoseDto(DoseUnit.Seconds, 15), range, null)
        ]);
        var routine = await (await client.PostAsJsonAsync("/api/v1/mobility-routines",
            new CreateMobilityRoutineCommand("Home yoga", 20, [ladder], MobilityRoutineKind.YogaFlow))).Content.ReadFromJsonAsync<MobilityRoutineDto>();

        var clean = new[] { new DrillFeedbackDto("Reverse plank ladder", DrillOutcome.Clean) };
        await client.PostAsJsonAsync($"/api/v1/mobility-routines/{routine!.Id}/feedback", new DrillFeedbackRequest("s1", clean));
        var second = await client.PostAsJsonAsync($"/api/v1/mobility-routines/{routine.Id}/feedback", new DrillFeedbackRequest("s2", clean));
        var stepped = await second.Content.ReadFromJsonAsync<DrillFeedbackResultDto>();
        var undo = await client.PostAsync($"/api/v1/mobility-routines/{routine.Id}/progression/undo", null);
        var bump = await client.PostAsJsonAsync($"/api/v1/mobility-routines/{routine.Id}/hold-increase", new HoldIncreaseRequest(15));
        var suggestion = await client.PostAsJsonAsync($"/api/v1/mobility-routines/{routine.Id}/suggestion", new DrillSuggestionRequest("Reverse plank ladder", true));

        routine.Kind.Should().Be(MobilityRoutineKind.YogaFlow);
        stepped!.Changes.Should().ContainSingle().Which.Kind.Should().Be(DrillChangeKind.DoseIncreased);
        stepped.Routine.Drills[0].Dose.Amount.Should().Be(20);
        (await undo.Content.ReadFromJsonAsync<MobilityRoutineDto>())!.Drills[0].Dose.Amount.Should().Be(15);
        (await bump.Content.ReadFromJsonAsync<MobilityRoutineDto>())!.Drills[0].Dose.Amount.Should().Be(30);
        suggestion.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task HomeSessions_AreAddedOnce_AndADoneOneKeepsWhatItWorked()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var plan = await (await client.PostAsJsonAsync("/api/v1/plans", CreatePlanBody())).Content.ReadFromJsonAsync<TrainingPlanDto>();

        await client.PostAsync("/api/v1/mobility-routines/home-sessions", null);
        var added = await client.PostAsync("/api/v1/mobility-routines/home-sessions", null);
        var sessions = (await added.Content.ReadFromJsonAsync<List<MobilityRoutineDto>>())!;
        var pelvis = sessions.Single(r => r.HomeSession == "pelvis");
        var done = await client.PostAsJsonAsync($"/api/v1/plans/{plan!.Id}/completions", new CompleteSessionRequest(plan.StartDate, SessionKind.Mobility,
            MobilityRoutineId: pelvis.Id, DurationMinutes: 14, Work: [new DrillWorkDto("Bridge hold", "Pelvis", 90, 3)]));
        var history = await client.GetFromJsonAsync<List<HomeSessionLogDto>>($"/api/v1/mobility-routines/history?from={plan.StartDate:yyyy-MM-dd}");
        var later = await client.GetFromJsonAsync<List<HomeSessionLogDto>>($"/api/v1/mobility-routines/history?from={plan.StartDate.AddDays(1):yyyy-MM-dd}");

        sessions.Should().HaveCount(3);
        done.StatusCode.Should().Be(HttpStatusCode.OK);
        var log = history.Should().ContainSingle().Subject;
        log.RoutineName.Should().Be("Pelvis and hips");
        log.Minutes.Should().Be(14);
        log.Work.Should().Equal(new DrillWorkDto("Bridge hold", "Pelvis", 90, 3));
        later.Should().BeEmpty();
    }

    [Fact]
    public async Task FollowAlongRoutine_IsCreatedWithALinkAndNoDrills()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var created = await client.PostAsJsonAsync("/api/v1/mobility-routines",
            new CreateMobilityRoutineCommand("Hip video", 25, [], MobilityRoutineKind.FollowAlong, "https://example.com/flow"));
        var unsafeLink = await client.PostAsJsonAsync("/api/v1/mobility-routines",
            new CreateMobilityRoutineCommand("Bad", 25, [], MobilityRoutineKind.FollowAlong, "javascript:alert(1)"));

        created.StatusCode.Should().Be(HttpStatusCode.Created);
        (await created.Content.ReadFromJsonAsync<MobilityRoutineDto>())!.FollowAlongUrl.Should().Be("https://example.com/flow");
        unsafeLink.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
    }

    private static CreateMobilityRoutineCommand MobilityABody() => new("Mobility A", 10,
        [new MobilityDrillDto("Open books", 2, new DrillDoseDto(DoseUnit.Reps, 5), SideBias.Left, null, null, true)]);

    [Fact]
    public async Task MobilityRoutines_RenameChangeMinutesThenDelete()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var routine = await (await client.PostAsJsonAsync("/api/v1/mobility-routines", MobilityABody())).Content.ReadFromJsonAsync<MobilityRoutineDto>();

        var renamed = await client.PutAsJsonAsync($"/api/v1/mobility-routines/{routine!.Id}", new UpdateMobilityRoutineRequest("Gym warm-up", 12));
        var badRename = await client.PutAsJsonAsync($"/api/v1/mobility-routines/{routine.Id}", new UpdateMobilityRoutineRequest(" ", 12));
        var afterRename = await client.GetFromJsonAsync<List<MobilityRoutineDto>>("/api/v1/mobility-routines");
        var deleted = await client.DeleteAsync($"/api/v1/mobility-routines/{routine.Id}");
        var deletedAgain = await client.DeleteAsync($"/api/v1/mobility-routines/{routine.Id}");
        var afterDelete = await client.GetFromJsonAsync<List<MobilityRoutineDto>>("/api/v1/mobility-routines");

        renamed.StatusCode.Should().Be(HttpStatusCode.OK);
        badRename.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        afterRename.Should().ContainSingle().Which.Should().Match<MobilityRoutineDto>(r => r.Name == "Gym warm-up" && r.TargetMinutes == 12 && r.Drills.Count == 1);
        deleted.StatusCode.Should().Be(HttpStatusCode.NoContent);
        deletedAgain.StatusCode.Should().Be(HttpStatusCode.NotFound);
        afterDelete.Should().BeEmpty();
    }

    [Fact]
    public async Task MobilityRoutines_DeleteWhileScheduledInAPlan_IsAConflict()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var routine = await (await client.PostAsJsonAsync("/api/v1/mobility-routines", MobilityABody())).Content.ReadFromJsonAsync<MobilityRoutineDto>();
        var body = CreatePlanBody() with
        {
            Schedule =
            [
                new ScheduledSessionDto(DayOfWeek.Monday, SessionKind.Lift, DayNumber.Day1, null, null, "Upper A"),
                new ScheduledSessionDto(DayOfWeek.Wednesday, SessionKind.Mobility, null, null, routine!.Id, "Mobility A")
            ]
        };
        (await client.PostAsJsonAsync("/api/v1/plans", body)).StatusCode.Should().Be(HttpStatusCode.Created);

        var deleted = await client.DeleteAsync($"/api/v1/mobility-routines/{routine.Id}");
        var list = await client.GetFromJsonAsync<List<MobilityRoutineDto>>("/api/v1/mobility-routines");

        deleted.StatusCode.Should().Be(HttpStatusCode.Conflict);
        list.Should().ContainSingle();
    }

    [Fact]
    public async Task MobilityRoutines_AnotherUserCannotRenameOrDelete()
    {
        // The test host's current user is whichever client was created last, so make each client just before its calls.
        var ownerId = $"user_{Guid.NewGuid():N}";
        var owner = _factory.CreateAuthenticatedClient(ownerId);
        var routine = await (await owner.PostAsJsonAsync("/api/v1/mobility-routines", MobilityABody())).Content.ReadFromJsonAsync<MobilityRoutineDto>();
        var stranger = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");

        var renamed = await stranger.PutAsJsonAsync($"/api/v1/mobility-routines/{routine!.Id}", new UpdateMobilityRoutineRequest("Mine", 5));
        var deleted = await stranger.DeleteAsync($"/api/v1/mobility-routines/{routine.Id}");

        renamed.StatusCode.Should().Be(HttpStatusCode.NotFound);
        deleted.StatusCode.Should().Be(HttpStatusCode.NotFound);
        owner = _factory.CreateAuthenticatedClient(ownerId);
        (await owner.GetFromJsonAsync<List<MobilityRoutineDto>>("/api/v1/mobility-routines")).Should().ContainSingle().Which.Name.Should().Be("Mobility A");
    }
}
