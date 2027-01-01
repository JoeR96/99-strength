using A2S.Domain.Aggregates.Cardio;

namespace A2S.Domain.Aggregates.Workout.Cardio;

/// <summary>A lane's ladder plus its fixed warm-up and cool-down, and whether speed must be set before a session.</summary>
public record CardioLanePreset(
    CardioLane Lane,
    IReadOnlyList<CardioStageDefinition> Stages,
    CardioSegment? WarmUp,
    CardioSegment? CoolDown,
    bool RequiresSpeed);

/// <summary>The shipped ladders. Each lane has a default: stair climber (hard) and incline walk (easy).</summary>
public static class CardioLanes
{
    private const decimal TopLevel = 20m;

    public static CardioLanePreset Default(CardioLane lane) => lane switch
    {
        CardioLane.Hard => StairClimber(),
        CardioLane.Easy => InclineWalk(),
        _ => throw new ArgumentOutOfRangeException(nameof(lane), lane, "Unknown cardio lane")
    };

    public static CardioLanePreset For(CardioLadderKind ladder) => ladder switch
    {
        CardioLadderKind.StairClimber => StairClimber(),
        CardioLadderKind.InclineWalk => InclineWalk(),
        CardioLadderKind.SpinIntervals => SpinIntervals(),
        CardioLadderKind.EasySpin => EasySpin(),
        CardioLadderKind.SteadyStairs => SteadyStairs(),
        _ => throw new ArgumentOutOfRangeException(nameof(ladder), ladder, "Unknown cardio ladder")
    };

    /// <summary>35 min on a spin bike: 5 min easy, 4 × 4/3 at a hard level asked first (+1 per step), 5 min easy.</summary>
    public static CardioLanePreset SpinIntervals() => new(
        CardioLane.Hard,
        [
            IntensityStage("4 × 4", CardioStageKind.Intervals, fixedMinutes: null, format: new IntervalFormat(4, 4, 3), asks: true)
        ],
        WarmUp: new CardioSegment(5, 3m),
        CoolDown: new CardioSegment(5, 3m),
        RequiresSpeed: false);

    /// <summary>20 min easy on a spin bike at a level asked first; +1 level when it feels easy.</summary>
    public static CardioLanePreset EasySpin() => new(
        CardioLane.Easy,
        [
            IntensityStage("Easy ride", CardioStageKind.Continuous, fixedMinutes: 20, format: null, asks: true)
        ],
        WarmUp: null,
        CoolDown: null,
        RequiresSpeed: false);

    /// <summary>
    /// Stairs with real time from day one: 3 min easy, work, 2 min easy. Stage 1: 25 min steady at a level asked first,
    /// +1 level three times. Stage 2: 4 × 3/3 at a hard level asked on entry. Stage 3: 4 × 4/3, +1 level per step.
    /// </summary>
    public static CardioLanePreset SteadyStairs() => new(
        CardioLane.Hard,
        [
            IntensityStage("Steady", CardioStageKind.Continuous, fixedMinutes: 25, format: null, asks: true, steps: 3),
            IntensityStage("3-minute rounds", CardioStageKind.Intervals, fixedMinutes: null, format: new IntervalFormat(4, 3, 3), asks: true, steps: 2),
            IntensityStage("4 × 4", CardioStageKind.Intervals, fixedMinutes: null, format: new IntervalFormat(4, 4, 3), asks: false)
        ],
        WarmUp: new CardioSegment(3, 3m),
        CoolDown: new CardioSegment(2, 3m),
        RequiresSpeed: false);

    private static CardioStageDefinition IntensityStage(
        string name, CardioStageKind kind, int? fixedMinutes, IntervalFormat? format, bool asks, int? steps = null) => new(
        name, kind, CardioStepAxis.Intensity, IntensityUnit.Level,
        MinMinutes: null, MaxMinutes: null, MinuteStep: null, FixedMinutes: fixedMinutes,
        Formats: format is null ? null : [format],
        IntensityOnEntry: null, AsksForIntensity: asks, AskSuggestValue: null, AskSuggestOffset: asks ? 2m : null,
        IntensityStep: 1m, IntensityCap: TopLevel, SpeedStepOnEntry: null, RepeatsAtTop: false,
        RecoveryLevel: format is null ? null : 3m, IntensitySteps: steps);

    /// <summary>
    /// Warm-up 3 min L3, cool-down 2 min L3. Stage 1: continuous 6 → 12 min at level 6 (+1 min).
    /// Stage 2: 4 × 2/2 → 4 × 3/3 at a hard level asked on entry (continuous level + 2), recoveries at L3.
    /// Stage 3: 4 × 4/3, hard level +1 per step up to 20.
    /// </summary>
    public static CardioLanePreset StairClimber() => new(
        CardioLane.Hard,
        [
            new CardioStageDefinition(
                "Continuous", CardioStageKind.Continuous, CardioStepAxis.Minutes, IntensityUnit.Level,
                MinMinutes: 6, MaxMinutes: 12, MinuteStep: 1, FixedMinutes: null, Formats: null,
                IntensityOnEntry: 6m, AsksForIntensity: false, AskSuggestValue: null, AskSuggestOffset: null,
                IntensityStep: 1m, IntensityCap: null, SpeedStepOnEntry: null, RepeatsAtTop: false, RecoveryLevel: null),
            new CardioStageDefinition(
                "Intervals", CardioStageKind.Intervals, CardioStepAxis.IntervalFormat, IntensityUnit.Level,
                MinMinutes: null, MaxMinutes: null, MinuteStep: null, FixedMinutes: null,
                Formats: [new IntervalFormat(4, 2, 2), new IntervalFormat(4, 3, 3)],
                IntensityOnEntry: null, AsksForIntensity: true, AskSuggestValue: null, AskSuggestOffset: 2m,
                IntensityStep: 1m, IntensityCap: null, SpeedStepOnEntry: null, RepeatsAtTop: false, RecoveryLevel: 3m),
            new CardioStageDefinition(
                "4 × 4", CardioStageKind.Intervals, CardioStepAxis.Intensity, IntensityUnit.Level,
                MinMinutes: null, MaxMinutes: null, MinuteStep: null, FixedMinutes: null,
                Formats: [new IntervalFormat(4, 4, 3)],
                IntensityOnEntry: null, AsksForIntensity: false, AskSuggestValue: null, AskSuggestOffset: null,
                IntensityStep: 1m, IntensityCap: 20m, SpeedStepOnEntry: null, RepeatsAtTop: false, RecoveryLevel: 3m)
        ],
        WarmUp: new CardioSegment(3, 3m),
        CoolDown: new CardioSegment(2, 3m),
        RequiresSpeed: false);

    /// <summary>
    /// No warm-up or cool-down. Stage 1: 10 → 30 min (+2 min) at an incline asked on the first session (5 % suggested).
    /// Stage 2: 30 min, incline +1 % to 12 %. Stage 3: 30 min, speed +0.3 km/h and incline back to 8 %,
    /// then +1 % to 12 % again, repeating. Speed is asked on the first session.
    /// </summary>
    public static CardioLanePreset InclineWalk() => new(
        CardioLane.Easy,
        [
            new CardioStageDefinition(
                "Longer", CardioStageKind.Continuous, CardioStepAxis.Minutes, IntensityUnit.InclinePercent,
                MinMinutes: 10, MaxMinutes: 30, MinuteStep: 2, FixedMinutes: null, Formats: null,
                IntensityOnEntry: null, AsksForIntensity: true, AskSuggestValue: 5m, AskSuggestOffset: null,
                IntensityStep: 1m, IntensityCap: null, SpeedStepOnEntry: null, RepeatsAtTop: false, RecoveryLevel: null),
            new CardioStageDefinition(
                "Steeper", CardioStageKind.Continuous, CardioStepAxis.Intensity, IntensityUnit.InclinePercent,
                MinMinutes: null, MaxMinutes: null, MinuteStep: null, FixedMinutes: 30, Formats: null,
                IntensityOnEntry: null, AsksForIntensity: false, AskSuggestValue: null, AskSuggestOffset: null,
                IntensityStep: 1m, IntensityCap: 12m, SpeedStepOnEntry: null, RepeatsAtTop: false, RecoveryLevel: null),
            new CardioStageDefinition(
                "Faster", CardioStageKind.Continuous, CardioStepAxis.Intensity, IntensityUnit.InclinePercent,
                MinMinutes: null, MaxMinutes: null, MinuteStep: null, FixedMinutes: 30, Formats: null,
                IntensityOnEntry: 8m, AsksForIntensity: false, AskSuggestValue: null, AskSuggestOffset: null,
                IntensityStep: 1m, IntensityCap: 12m, SpeedStepOnEntry: 0.3m, RepeatsAtTop: true, RecoveryLevel: null)
        ],
        WarmUp: null,
        CoolDown: null,
        RequiresSpeed: true);
}
