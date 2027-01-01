using A2S.Application.Hevy;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Common;
using A2S.Domain.Services;

namespace A2S.Application.DTOs;

/// <summary>Domain ↔ DTO mapping for the plan, cardio and mobility aggregates.</summary>
public static class PlanMappings
{
    public static TrainingPlanDto ToDto(this TrainingPlan plan) => new(
        plan.Id.Value,
        plan.Name,
        plan.StartDate,
        plan.IsActive,
        plan.LinkedWorkoutId?.Value,
        plan.StartWeightKg,
        new WeeklyAllowancesDto(plan.Allowances.FlexibleMeals, plan.Allowances.AlcoholOccasions),
        new HighIntensityTargetDto(plan.HighIntensityTarget.MinMinutes, plan.HighIntensityTarget.MaxMinutes),
        plan.Schedule.Select(ToDto).ToList(),
        plan.Phases.Select(p => new PlanPhaseDto(p.Type, p.From, p.To, p.Note, p.Label, p.Changes,
            p.Swaps.Select(s => new PhaseSwapDto(s.FromExercise, s.ToExercise)).ToList())).ToList(),
        plan.Checkpoints.Select(c => new CheckpointDto(c.Date, c.TargetKg, c.Note)).ToList(),
        plan.Completions.Select(ToDto).ToList(),
        plan.AllowanceUses.Select(u => new AllowanceUseDto(u.Date, u.Kind)).ToList());

    public static ScheduledSessionDto ToDto(this ScheduledSession session) => new(
        session.Day,
        session.Kind,
        session.LiftDay,
        session.CardioProtocolId?.Value,
        session.MobilityRoutineId?.Value,
        session.Label,
        session.WarmUpRoutineId?.Value,
        session.Finisher?.CardioProtocolId?.Value,
        session.CardioTrackId?.Value,
        session.Finisher?.CardioTrackId?.Value,
        session.Finisher?.Fixed?.ToDto());

    public static FixedActivityDto ToDto(this FixedActivity activity) => new(activity.Kind.ToString(), activity.Minutes, activity.Notes);

    public static FixedActivity ToDomain(this FixedActivityDto dto) => new(
        Enum.TryParse<FixedActivityKind>(dto.Kind, ignoreCase: true, out var kind) ? kind
            : throw new A2S.Domain.Common.BusinessRuleViolationException($"Unknown cool-down kind '{dto.Kind}'"),
        dto.Minutes,
        dto.Notes);

    public static ScheduledSession ToDomain(this ScheduledSessionDto dto) => new(
        dto.Day,
        dto.Kind,
        dto.LiftDay,
        dto.CardioProtocolId is { } cardio ? new CardioProtocolId(cardio) : null,
        dto.MobilityRoutineId is { } mobility ? new MobilityRoutineId(mobility) : null,
        dto.Label,
        dto.WarmUpRoutineId is { } warmUp ? new MobilityRoutineId(warmUp) : null,
        dto.FinisherCardioProtocolId is { } finisher ? new SessionFinisher(new CardioProtocolId(finisher))
            : dto.FinisherCardioTrackId is { } finisherTrack ? SessionFinisher.ForTrack(new CardioTrackId(finisherTrack))
            : dto.FinisherFixed is { } finisherFixed ? SessionFinisher.ForFixed(finisherFixed.ToDomain()) : null,
        dto.CardioTrackId is { } track ? new CardioTrackId(track) : null);

    public static SessionCompletionDto ToDto(this SessionCompletion completion) => new(
        completion.Id.Value,
        completion.Date,
        completion.Kind,
        completion.LiftDay,
        completion.CardioProtocolId?.Value,
        completion.MobilityRoutineId?.Value,
        completion.Source,
        completion.HevyWorkoutId,
        completion.RecordedAtUtc,
        completion.Cardio?.ToDto(),
        completion.DrillTicks,
        completion.CardioTrackId?.Value,
        completion.DurationMinutes,
        completion.Work?.Select(ToDto).ToList());

    public static DrillWorkDto ToDto(this DrillWork work) => new(work.Drill, work.Area, work.Seconds, work.Sets);

    public static CardioLogDto ToDto(this CardioLog log) =>
        new(log.DurationSeconds, log.AvgHeartRate, log.Rpe, log.DistanceMeters, log.Notes, log.HighIntensityMinutes,
            log.Effort, log.IntensityUnit, log.IntensityValue, log.Floors, log.Steps, log.MaxHeartRate, log.Zone5Minutes,
            log.Pain, log.PainArea, log.Source);

    public static CardioLog ToDomain(this CardioLogDto dto) =>
        new(dto.DurationSeconds, dto.AvgHeartRate, dto.Rpe, dto.DistanceMeters, dto.Notes, dto.HighIntensityMinutes,
            dto.Effort, dto.IntensityUnit, dto.IntensityValue, dto.Floors, dto.Steps, dto.MaxHeartRate, dto.Zone5Minutes,
            dto.Pain, dto.PainArea, dto.Source) { WorkMinutes = dto.WorkMinutes is > 0 ? dto.WorkMinutes : null };

    public static TodaySessionDto ToDto(this PlanDaySession session) => session.ToDto(hevyRoutineId: null);

    public static TodaySessionDto ToDto(this PlanDaySession session, string? hevyRoutineId) => new(
        session.Session.Kind,
        session.Session.Label,
        session.Status,
        session.Session.LiftDay,
        session.Session.CardioProtocolId?.Value,
        session.Session.MobilityRoutineId?.Value,
        session.Completion?.Id.Value,
        hevyRoutineId);

    public static PlanDayDto ToDto(this PlanDay day) =>
        new(day.Date, day.Phase, day.Sessions.Select(s => s.ToDto()).ToList());

    /// <summary>Maps a day with each session's pushed Hevy routine id (<see cref="HevyRoutineLookup"/>) filled in.</summary>
    public static PlanDayDto ToDto(this PlanDay day, TrainingPlanId planId, HevyRoutineLookup routines) =>
        new(day.Date, day.Phase, day.Sessions.Select(s => s.ToDto(routines.For(planId, day.Date, s.Session))).ToList());

    public static WeeklyGoalsDto ToDto(this WeeklyGoals goals) => new(
        goals.WeekStart,
        goals.LiftsPlanned, goals.LiftsDone,
        goals.CardioPlanned, goals.CardioDone,
        goals.MobilityPlanned, goals.MobilityDone,
        goals.FlexibleMealsUsed, goals.FlexibleMealsAllowed,
        goals.AlcoholOccasions, goals.AlcoholAllowed,
        goals.HighIntensityMinutesDone, goals.HighIntensityMinutesMin, goals.HighIntensityMinutesMax);

    public static CardioProtocolDto ToDto(this CardioProtocol protocol) => new(
        protocol.Id.Value,
        protocol.Name,
        protocol.Kind,
        protocol.Intervals.Select(i => new CardioIntervalDto(i.Label, i.Seconds, i.Effort)).ToList(),
        protocol.TotalMinutes,
        protocol.Notes,
        protocol.WeekIndex,
        protocol.RepeatWeek);

    public static MobilityRoutineDto ToDto(this MobilityRoutine routine) => new(
        routine.Id.Value,
        routine.Name,
        routine.TargetMinutes,
        routine.Drills.Select(ToDto).ToList(),
        routine.Kind,
        routine.FollowAlongUrl,
        routine.ProgressionLog.Where(e => e.Kind != DrillChangeKind.SessionRecorded).TakeLast(20).Reverse().Select(ToDto).ToList(),
        routine.ProgressionLog.Any(e => !e.Undone && e.Before is not null),
        routine.HomeSessionKey);

    public static DrillProgressionEntryDto ToDto(this DrillProgressionEntry entry) =>
        new(entry.ChangeId, entry.At, entry.DrillName, entry.Kind, entry.Reason, entry.Undone);

    public static MobilityDrillDto ToDto(this MobilityDrill drill) => new(
        drill.Name,
        drill.Sets,
        new DrillDoseDto(drill.Dose.Unit, drill.Dose.Amount),
        drill.ExtraSetSide,
        drill.Cues,
        drill.StandingAlternative,
        drill.PerSide,
        drill.Levels.Select(l => new DrillLevelDto(l.Name, l.Description, l.Sets, new DrillDoseDto(l.Dose.Unit, l.Dose.Amount),
            l.Range is { } r ? new DoseRangeDto(r.Min, r.Max, r.Step) : null, l.Cues)).ToList(),
        drill.CurrentLevel,
        drill.CleanStreak,
        drill.SuggestedLevel);

    public static MobilityDrill ToDomain(this MobilityDrillDto dto) => new(
        dto.Name,
        dto.Sets,
        new DrillDose(dto.Dose.Unit, dto.Dose.Amount),
        dto.ExtraSetSide,
        dto.Cues,
        dto.StandingAlternative,
        dto.PerSide,
        dto.Levels?.Select(l => new DrillLevel(l.Name, l.Description, l.Sets, new DrillDose(l.Dose.Unit, l.Dose.Amount),
            l.Range is { } r ? new DoseRange(r.Min, r.Max, r.Step) : null, l.Cues)).ToList(),
        dto.CurrentLevel,
        dto.CleanStreak,
        dto.SuggestedLevel);
}
