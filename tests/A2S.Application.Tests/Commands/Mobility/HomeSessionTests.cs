using A2S.Application.Commands.Mobility;
using A2S.Application.Commands.Plans;
using A2S.Application.Common;
using A2S.Application.DTOs;
using A2S.Application.Mobility;
using A2S.Application.Queries.Plans;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;
using FluentAssertions;
using NSubstitute;
using Xunit;

namespace A2S.Application.Tests.Commands.Mobility;

public class HomeSessionTests
{
    private static readonly UserId Joe = new("user_home_sessions_0001");
    private static readonly DateOnly Monday = new(2026, 12, 28);

    private readonly IMobilityRoutineRepository _routines = Substitute.For<IMobilityRoutineRepository>();
    private readonly ITrainingPlanRepository _plans = Substitute.For<ITrainingPlanRepository>();
    private readonly ICurrentUserService _user = Substitute.For<ICurrentUserService>();
    private readonly List<MobilityRoutine> _stored = [];

    public HomeSessionTests()
    {
        _user.UserId.Returns(Joe.Value);
        _routines.ListForUserAsync(Joe, Arg.Any<CancellationToken>()).Returns(_ => _stored.ToList());
        _routines.AddAsync(Arg.Do<MobilityRoutine>(_stored.Add), Arg.Any<CancellationToken>());
    }

    private Task<Result<IReadOnlyList<MobilityRoutineDto>>> Add() =>
        new AddHomeSessionsCommandHandler(_routines, Substitute.For<IUnitOfWork>(), _user).Handle(new AddHomeSessionsCommand(), CancellationToken.None);

    [Fact]
    public async Task Adding_GivesTheThreeSessionsOnce_EvenAfterARename()
    {
        (await Add()).Value.Select(r => r.HomeSession).Should().BeEquivalentTo("pelvis", "posture", "whole");
        _stored[0].UpdateDetails("My hips", 20);

        var again = await Add();

        again.Value.Should().HaveCount(3);
        _stored.Should().HaveCount(3);
    }

    [Fact]
    public async Task TheSidePlank_HasOneMoreSetOnTheLeft()
    {
        await Add();

        _stored.Single(r => r.HomeSessionKey == HomeSessionCatalog.Pelvis).Drills.Single(d => d.Name == "Side plank").ExtraSetSide.Should().Be(SideBias.Left);
    }

    [Fact]
    public async Task AStrainedStretch_IsShorterNextTime()
    {
        await Add();
        var pelvis = _stored.Single(r => r.HomeSessionKey == HomeSessionCatalog.Pelvis);

        pelvis.RecordFeedback("s1", [new DrillFeedback("Half-kneeling hip flexor", DrillOutcome.Strained)], DateTimeOffset.UtcNow);

        pelvis.Drills.Single(d => d.Name == "Half-kneeling hip flexor").Dose.Amount.Should().Be(45);
    }

    [Fact]
    public async Task History_ReadsEveryPlan_WithWhatEachDrillAdded()
    {
        await Add();
        var pelvis = _stored[0];
        TrainingPlan Plan(string name, DateOnly start) => TrainingPlan.Create(Joe, name, start, [ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Upper A")], 90m);
        var old = Plan("Old", Monday.AddDays(-28));
        old.CompleteSession(Monday.AddDays(-7), SessionKind.Mobility, CompletionSource.Manual, mobility: pelvis.Id);
        var now = Plan("Now", Monday);
        now.CompleteSession(Monday, SessionKind.Mobility, CompletionSource.Manual, mobility: pelvis.Id, durationMinutes: 9,
            work: [new DrillWork("Bridge hold", "Pelvis", 90, 3)]);
        now.CompleteSession(Monday, SessionKind.Lift, CompletionSource.Manual, liftDay: DayNumber.Day1);
        _plans.ListForUserAsync(Joe, Arg.Any<CancellationToken>()).Returns([now, old]);

        var handler = new GetHomeSessionHistoryQueryHandler(_plans, _routines, _user);
        var all = (await handler.Handle(new GetHomeSessionHistoryQuery(null), CancellationToken.None)).Value;
        var recent = (await handler.Handle(new GetHomeSessionHistoryQuery(Monday), CancellationToken.None)).Value;

        all.Select(l => l.Minutes).Should().Equal(16, 9);
        all[0].Work.Should().BeNull();
        recent.Should().ContainSingle().Which.Work.Should().Equal(new DrillWorkDto("Bridge hold", "Pelvis", 90, 3));
    }

    [Fact]
    public void OnlyAHomeSession_CarriesDrillWork()
    {
        var plan = TrainingPlan.Create(Joe, "Plan", Monday, [ScheduledSession.Lift(DayOfWeek.Monday, DayNumber.Day1, "Upper A")], 90m);

        var act = () => plan.CompleteSession(Monday, SessionKind.Lift, CompletionSource.Manual, liftDay: DayNumber.Day1, work: [new DrillWork("Bridge hold", null, 30, 1)]);

        act.Should().Throw<DomainException>();
    }
}
