using A2S.Application.DTOs;
using A2S.Application.SuggestedPlans;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Common;

namespace A2S.Application.Mobility;

/// <summary>
/// The built-in home sessions: pelvis and hips, head and upper back, whole body. They become ordinary routines of the
/// person (so they can be edited, rated and scheduled), recognised by <see cref="MobilityRoutine.HomeSessionKey"/>.
/// Posture work pairs stretches with strength holds; stretches hold for 60 s. Doses are the middle length: the
/// client does one set of each for the short one and one more for the long one. The web app keeps each drill's picture,
/// muscles and area by name (<c>features/home/drills.ts</c>), so rename a drill in both places.
/// </summary>
public static class HomeSessionCatalog
{
    public const string Pelvis = "pelvis";
    public const string Posture = "posture";
    public const string Whole = "whole";

    public static IReadOnlyDictionary<string, MobilityRoutineSpec> Sessions { get; } = new Dictionary<string, MobilityRoutineSpec>
    {
        [Pelvis] = new("Pelvis and hips", 17, [Breathing(), HipFlexor(2), Bridge(3), DeadBug(), ReverseCrunch(), LongLeverPlank(), SidePlank(), FigureFour()], MobilityRoutineKind.Corrective),
        [Posture] = new("Head, neck and upper back", 12, [CatCow(), ChinNods(2), WallSlides(), Doorway(2), Puppy(2)], MobilityRoutineKind.Corrective),
        [Whole] = new("Whole body", 18, [ChinNods(2), HipFlexor(1), Bridge(1), Doorway(1), Puppy(1), HamstringFold(), CalfStretch()], MobilityRoutineKind.Stretch)
    };

    /// <summary>The session as a new routine of the person.</summary>
    public static MobilityRoutine Create(UserId userId, string key)
    {
        var spec = Sessions[key];
        return MobilityRoutine.Create(userId, spec.Name, spec.TargetMinutes, spec.Drills.Select(d => d.ToDomain()), spec.Kind ?? MobilityRoutineKind.Stretch, homeSessionKey: key);
    }

    /// <summary>
    /// Adds the built-in drills a person's copy of the session lacks, each after the drill it follows in the catalogue.
    /// Their own changes stay.
    /// </summary>
    public static bool AddMissingDrills(MobilityRoutine routine)
    {
        var drills = Sessions[routine.HomeSessionKey!].Drills;
        var added = false;
        for (var i = 0; i < drills.Count; i++)
        {
            bool Has(string name) => routine.Drills.Any(d => string.Equals(d.Name, name, StringComparison.OrdinalIgnoreCase));
            if (Has(drills[i].Name))
            {
                continue;
            }

            var before = drills.Take(i).LastOrDefault(d => Has(d.Name));
            var at = before is null ? 0 : routine.Drills.ToList().FindIndex(d => string.Equals(d.Name, before.Name, StringComparison.OrdinalIgnoreCase)) + 1;
            routine.AddDrill(drills[i].ToDomain());
            routine.MoveDrill(drills[i].Name, at);
            added = true;
        }

        return added;
    }

    private static DoseRangeDto Stretch => new(30, 60, 15);

    private static MobilityDrillDto Breathing() => Plain("90/90 breathing", 1, 60,
        "On your back, calves on a sofa. Long breath out until the ribs drop. Lower back heavy.");

    private static MobilityDrillDto HipFlexor(int sets) => Levelled("Half-kneeling hip flexor", sets, 60, Stretch,
        "Tuck your tail under, squeeze the back glute, then ease forward.",
        "Cushion under the knee, smaller shift forward", "Reach the same-side arm up and lean slightly away", perSide: true);

    private static MobilityDrillDto Bridge(int sets) => Levelled("Bridge hold", sets, 30, new DoseRangeDto(20, 40, 10),
        "Tuck the pelvis first, then lift. Glutes work, not the lower back.",
        "Smaller lift", "One leg at a time, half the hold each");

    private static MobilityDrillDto DeadBug() => Levelled("Dead bug", 2, 40, new DoseRangeDto(20, 60, 10),
        "Lower back stays down. Breathe out as the arm and leg reach, then swap sides.",
        "Move only the legs, heels tapping", "Squeeze a cushion between hand and knee");

    private static MobilityDrillDto ReverseCrunch() => Levelled("Reverse crunch", 1, 40, new DoseRangeDto(20, 60, 10),
        "On your back, knees bent. Curl the pelvis up off the floor, lower slowly. About ten reps.",
        "Smaller curl, feet touch down between reps", "Legs straighter");

    private static MobilityDrillDto LongLeverPlank() => Levelled("Long-lever plank", 2, 30, new DoseRangeDto(20, 40, 5),
        "Elbows a little ahead of the shoulders. Tuck the pelvis, squeeze the glutes.",
        "Elbows under the shoulders", "Elbows further ahead");

    private static MobilityDrillDto SidePlank() => Levelled("Side plank", 2, 20, new DoseRangeDto(10, 40, 5),
        "One straight line, hips forward. The left side gets one more set.",
        "Knees bent and down", "Lift the top leg", perSide: true) with { ExtraSetSide = SideBias.Left };

    private static MobilityDrillDto FigureFour() => Levelled("Seated figure-4", 1, 60, Stretch,
        "Sit on a chair, ankle on the other knee. Hinge forward with a long back.",
        "Stay upright", "Press the top knee down gently as you hinge", perSide: true);

    private static MobilityDrillDto CatCow() => Plain("Cat-cow", 1, 60,
        "Slowly round, then lift the chest, one breath each way.");

    private static MobilityDrillDto ChinNods(int sets) => Levelled("Chin nods", sets, 60, new DoseRangeDto(30, 60, 15),
        "On your back. Nod as if making a small double chin. Hold 5 seconds, relax, ten times.",
        "Folded towel under the head", "Lift the head a centimetre, chin still tucked");

    private static MobilityDrillDto WallSlides() => Levelled("Wall slides", 2, 45, new DoseRangeDto(30, 60, 15),
        "Back to the wall, ribs down, chin in. Slide the arms up without arching.",
        "Stop where the hands leave the wall", "Lift the hands off the wall at the top");

    private static MobilityDrillDto Doorway(int sets) => Levelled("Doorway chest stretch", sets, 60, Stretch,
        "Step through gently. Shoulder stays down and back.",
        "Smaller step", "Turn the chest away from the arm", perSide: true);

    private static MobilityDrillDto Puppy(int sets) => Levelled("Puppy pose", sets, 60, Stretch,
        "Hips over knees. Melt the chest down, ribs in.",
        "Forearms on the floor", "Hands on a book or block");

    private static MobilityDrillDto HamstringFold() => Levelled("One-leg hamstring fold", 2, 60, Stretch,
        "Hinge from the hips with a long back. A soft knee is fine.",
        "Sit on a cushion, knee bent", "Flex the foot toward you", perSide: true);

    private static MobilityDrillDto CalfStretch() => Levelled("Standing calf stretch", 2, 60, Stretch,
        "Hands on a wall, back leg long. The heel stays down.",
        "Shorter step back", "Front half of the foot on a book", perSide: true);

    private static MobilityDrillDto Plain(string name, int sets, int seconds, string cues) =>
        new(name, sets, new DrillDoseDto(DoseUnit.Seconds, seconds), SideBias.None, cues, null, false);

    /// <summary>Easier / Standard / Harder, starting at Standard with the dose inside the range, so a strain has somewhere to step back to.</summary>
    private static MobilityDrillDto Levelled(string name, int sets, int seconds, DoseRangeDto range, string cues, string easier, string harder, bool perSide = false)
    {
        var dose = new DrillDoseDto(DoseUnit.Seconds, seconds);
        return new MobilityDrillDto(name, sets, dose, SideBias.None, cues, null, perSide,
        [
            new DrillLevelDto("Easier", easier, sets, dose, range, cues),
            new DrillLevelDto("Standard", null, sets, dose, range, cues),
            new DrillLevelDto("Harder", harder, sets, dose, range, cues)
        ], CurrentLevel: 1);
    }
}
