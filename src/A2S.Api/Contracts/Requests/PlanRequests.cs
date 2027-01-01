using A2S.Application.Commands.Mobility;
using A2S.Application.DTOs;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Enums;

namespace A2S.Api.Contracts.Requests;

/// <summary>Body for <c>POST /api/v1/plans/suggested/cut-to-85</c>. Training maxes in kg; start weight defaults to 95 kg.</summary>
public sealed record StartSuggestedPlanRequest(decimal BenchTm, decimal SquatTm, decimal OhpTm, decimal DeadliftTm, decimal? StartWeightKg = null);

/// <summary>Body for <c>PUT /api/v1/plans/{id}/schedule</c>.</summary>
public sealed record UpdateScheduleRequest(IReadOnlyList<ScheduledSessionDto> Schedule);

/// <summary>Body for <c>POST /api/v1/plans/{id}/phases</c>.</summary>
public sealed record AddPhaseRequest(PhaseType Type, DateOnly From, DateOnly To, string? Note);

/// <summary>Body for <c>PUT /api/v1/plans/{id}/phases/{from}/changes</c>.</summary>
public sealed record SetPhaseChangesRequest(string? Label, IReadOnlyList<string>? Changes, IReadOnlyList<A2S.Application.DTOs.PhaseSwapDto>? Swaps);

/// <summary>Response of <c>GET /api/v1/plans/phase-heads-up</c>.</summary>
public sealed record PhaseHeadsUpResponse(A2S.Application.Commands.Plans.PhaseHeadsUpDto? HeadsUp);

/// <summary>Body for <c>POST /api/v1/plans/{id}/checkpoints</c>.</summary>
public sealed record AddCheckpointRequest(DateOnly Date, decimal TargetKg, string? Note);

/// <summary>Body for <c>POST /api/v1/plans/{id}/link-workout</c>.</summary>
public sealed record LinkWorkoutRequest(Guid WorkoutId);

/// <summary>Body for <c>POST /api/v1/plans/{id}/completions</c>.</summary>
public sealed record CompleteSessionRequest(
    DateOnly Date,
    SessionKind Kind,
    DayNumber? LiftDay = null,
    Guid? CardioProtocolId = null,
    Guid? MobilityRoutineId = null,
    CardioLogDto? Cardio = null,
    IReadOnlyList<bool>? DrillTicks = null,
    string? HevyWorkoutId = null,
    Guid? CardioTrackId = null,
    bool CompletedAsPrescribed = true,
    int? DurationMinutes = null,
    IReadOnlyList<DrillWorkDto>? Work = null);

/// <summary>Body for <c>POST /api/v1/plans/{id}/sessions/push</c>: the scheduled session of that kind on that date.</summary>
public sealed record PushSessionRequest(DateOnly Date, SessionKind Kind, DayNumber? LiftDay = null);

/// <summary>Body for <c>POST /api/v1/plans/{id}/allowances</c>.</summary>
public sealed record UseAllowanceRequest(DateOnly Date, AllowanceKind Kind);

/// <summary>Weekly zone 4–5 minutes band.</summary>
public sealed record SetHighIntensityTargetRequest(int MinMinutes, int MaxMinutes);

/// <summary>New plan name: required, at most 200 characters (trimmed).</summary>
public sealed record RenamePlanRequest(string Name);

/// <summary>Body for <c>PUT /api/v1/cardio-protocols/{id}/repeat-week</c>.</summary>
public sealed record SetRepeatWeekRequest(bool Repeat);

/// <summary>Body for <c>PUT /api/v1/mobility-routines/{id}/drills</c>.</summary>
public sealed record ReplaceDrillsRequest(IReadOnlyList<MobilityDrillDto> Drills);

public sealed record UpdateMobilityRoutineRequest(string Name, int TargetMinutes, MobilityRoutineKind? Kind = null, string? FollowAlongUrl = null);

/// <summary>Body for <c>POST /api/v1/mobility-routines/{id}/feedback</c>: how each drill felt in a finished session.</summary>
public sealed record DrillFeedbackRequest(string SessionKey, IReadOnlyList<DrillFeedbackDto> Feedback);

/// <summary>Body for <c>POST /api/v1/mobility-routines/{id}/suggestion</c>.</summary>
public sealed record DrillSuggestionRequest(string DrillName, bool Accept);

/// <summary>Body for <c>POST /api/v1/mobility-routines/{id}/hold-increase</c>.</summary>
public sealed record HoldIncreaseRequest(int Seconds);
