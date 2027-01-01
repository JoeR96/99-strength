using A2S.Domain.Common;

namespace A2S.Domain.Aggregates.Mobility;

/// <summary>Strongly-typed ID for a mobility check.</summary>
public readonly record struct MobilityCheckId(Guid Value);

/// <summary>A left and right measurement of the same test.</summary>
public readonly record struct SidePair(decimal? Left, decimal? Right);

/// <summary>
/// The five home measurements taken every four weeks, one check per user and local date. A test that was skipped is
/// null. Centimetres for <see cref="EarToWallCm"/>, <see cref="HipFlexorDropCm"/> (both better when smaller) and
/// <see cref="KneeToWallCm"/>; seconds for the bridge and the squat hold (all three better when bigger).
/// </summary>
public sealed class MobilityCheck : AggregateRoot<MobilityCheckId>
{
    public const int MaxBridgeSeconds = 60;
    public const int MaxSquatSeconds = 120;
    private const int MaxCm = 60;

    private MobilityCheck(MobilityCheckId id, UserId userId, DateOnly date) : base(id)
    {
        UserId = userId;
        Date = date;
    }

    // EF Core constructor
    private MobilityCheck() { }

    public UserId UserId { get; private set; }
    public DateOnly Date { get; private set; }
    public decimal? EarToWallCm { get; private set; }
    public decimal? HipFlexorDropLeftCm { get; private set; }
    public decimal? HipFlexorDropRightCm { get; private set; }
    public decimal? OneLegBridgeLeftSeconds { get; private set; }
    public decimal? OneLegBridgeRightSeconds { get; private set; }
    public decimal? KneeToWallLeftCm { get; private set; }
    public decimal? KneeToWallRightCm { get; private set; }
    public decimal? DeepSquatSeconds { get; private set; }

    public SidePair HipFlexorDropCm => new(HipFlexorDropLeftCm, HipFlexorDropRightCm);
    public SidePair OneLegBridgeSeconds => new(OneLegBridgeLeftSeconds, OneLegBridgeRightSeconds);
    public SidePair KneeToWallCm => new(KneeToWallLeftCm, KneeToWallRightCm);

    public static MobilityCheck Create(UserId userId, DateOnly date)
    {
        CheckRule(!string.IsNullOrWhiteSpace(userId.Value), "A mobility check needs an owner");
        return new MobilityCheck(new MobilityCheckId(Guid.NewGuid()), userId, date);
    }

    /// <summary>Replaces every measurement.</summary>
    public void Record(decimal? earToWallCm, SidePair hipFlexorDropCm, SidePair oneLegBridgeSeconds, SidePair kneeToWallCm, decimal? deepSquatSeconds)
    {
        decimal?[] all = [earToWallCm, hipFlexorDropCm.Left, hipFlexorDropCm.Right, oneLegBridgeSeconds.Left, oneLegBridgeSeconds.Right, kneeToWallCm.Left, kneeToWallCm.Right, deepSquatSeconds];
        CheckRule(all.Any(v => v is not null), "A mobility check needs at least one measurement");
        Within(MaxCm, "Measurements in centimetres", earToWallCm, hipFlexorDropCm.Left, hipFlexorDropCm.Right, kneeToWallCm.Left, kneeToWallCm.Right);
        Within(MaxBridgeSeconds, "The one-leg bridge", oneLegBridgeSeconds.Left, oneLegBridgeSeconds.Right);
        Within(MaxSquatSeconds, "The deep squat hold", deepSquatSeconds);

        EarToWallCm = earToWallCm;
        (HipFlexorDropLeftCm, HipFlexorDropRightCm) = (hipFlexorDropCm.Left, hipFlexorDropCm.Right);
        (OneLegBridgeLeftSeconds, OneLegBridgeRightSeconds) = (oneLegBridgeSeconds.Left, oneLegBridgeSeconds.Right);
        (KneeToWallLeftCm, KneeToWallRightCm) = (kneeToWallCm.Left, kneeToWallCm.Right);
        DeepSquatSeconds = deepSquatSeconds;
    }

    private static void Within(int max, string what, params decimal?[] values) =>
        CheckRule(values.All(v => v is null || (v >= 0 && v <= max)), $"{what} must be between 0 and {max}");
}
