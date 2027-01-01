using System.Text.Json.Serialization;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Common;
using A2S.Domain.Repositories;

namespace A2S.Application.Cardio;

/// <summary>A start-gate condition as the API sends and receives it.</summary>
public sealed record GateConditionDto(
    [property: JsonConverter(typeof(JsonStringEnumConverter<GateConditionType>))] GateConditionType Type,
    string? TrackTemplateKey = null,
    int? Minutes = null,
    decimal? Intensity = null,
    EffortRating? Effort = null,
    int? Weeks = null,
    IReadOnlyList<string>? Areas = null)
{
    public static GateConditionDto From(GateCondition c) =>
        new(c.Type, c.TrackTemplateKey, c.Minutes, c.Intensity, c.Effort, c.Weeks, c.Areas);

    public GateCondition ToDomain() =>
        GateCondition.Validate(new GateCondition(Type, TrackTemplateKey, Minutes, Intensity, Effort, Weeks, Areas));
}

public sealed record GateConditionResultDto(GateConditionDto Condition, bool Met, string Label, string Progress);

/// <summary>A gated track's progress: each condition, and whether "Start" should be suggested.</summary>
public sealed record GateProgressDto(IReadOnlyList<GateConditionResultDto> Conditions, bool AllMet, int MetCount);

/// <summary>
/// Gathers what start gates are checked against (the user's tracks, pain flags from track sessions and
/// plan completions) and runs the domain specs. Read-only.
/// </summary>
public sealed class CardioGateEvaluator
{
    private readonly ITrainingPlanRepository _plans;

    public CardioGateEvaluator(ITrainingPlanRepository plans)
    {
        _plans = plans;
    }

    /// <summary>Progress for every gated track, keyed by track id. Empty when no track is gated.</summary>
    public async Task<IReadOnlyDictionary<CardioTrackId, GateProgressDto>> EvaluateAsync(
        UserId userId, IReadOnlyList<CardioTrack> tracks, DateOnly today, CancellationToken ct)
    {
        var gated = tracks.Where(t => t.Status == CardioTrackStatus.Gated && t.StartGate.Count > 0).ToList();
        if (gated.Count == 0)
        {
            return new Dictionary<CardioTrackId, GateProgressDto>();
        }

        var plan = await _plans.GetActiveForUserAsync(userId, ct);
        var pain = tracks.SelectMany(t => t.Sessions).Select(s => new PainReport(s.Date, s.Pain, s.PainArea))
            .Concat(plan?.Completions.Where(c => c.Cardio is not null).Select(c => new PainReport(c.Date, c.Cardio!.Pain, c.Cardio.PainArea)) ?? [])
            .ToList();

        var inputs = new GateInputs(today, tracks, pain);
        return gated.ToDictionary(t => t.Id, t => ToDto(StartGate.Evaluate(t.StartGate, inputs)));
    }

    private static GateProgressDto ToDto(StartGateResult result) => new(
        result.Conditions.Select(c => new GateConditionResultDto(GateConditionDto.From(c.Condition), c.Met, c.Label, c.Progress)).ToList(),
        result.AllMet,
        result.MetCount);
}
