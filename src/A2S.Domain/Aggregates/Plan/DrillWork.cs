using A2S.Domain.Common;

namespace A2S.Domain.Aggregates.Plan;

/// <summary>
/// What one drill added in a finished home session. Kept on the completion so past weeks still add up after the
/// routine is edited. <see cref="Seconds"/> is time under the stretch or hold on one side (the better-covered side
/// of a per-side drill); <see cref="Sets"/> counts every set done, both sides together. Immutable value object.
/// </summary>
public sealed record DrillWork
{
    public const int MaxPerSession = 50;

    public string Drill { get; }

    /// <summary>The area it counts towards ("Hip flexors", "Pelvis"); null for warm-up drills that count towards none.</summary>
    public string? Area { get; }

    public int Seconds { get; }
    public int Sets { get; }

    public DrillWork(string drill, string? area, int seconds, int sets)
    {
        if (string.IsNullOrWhiteSpace(drill))
        {
            throw new BusinessRuleViolationException("Drill work needs the drill's name");
        }

        if (seconds is < 0 or > 36000 || sets is < 1 or > 200)
        {
            throw new BusinessRuleViolationException("Drill work is out of range");
        }

        Drill = drill.Trim();
        Area = string.IsNullOrWhiteSpace(area) ? null : area.Trim();
        Seconds = seconds;
        Sets = sets;
    }
}
