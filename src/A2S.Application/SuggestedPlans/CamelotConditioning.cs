using A2S.Application.Commands.CreateWorkout;
using A2S.Application.DTOs;
using A2S.Application.Mobility;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Aggregates.Workout.Cardio;
using A2S.Domain.Enums;
using A2S.Domain.Services;

namespace A2S.Application.SuggestedPlans;

/// <summary>
/// "Camelot Conditioning" (key "plan-v4"): 26 weeks of four lifting days that each finish with cardio, a long easy ride
/// on Saturday and a home session on six days. Incline Smith is the one A2S2 lift (auxiliary scheme, blocks 1, 2, 1, 2,
/// so the heaviest block is left out); everything else is reps per set at a fixed set count, so progress adds weight.
/// Lower days come first, which puts a day without lifting after the spin intervals and the stairs. Home sessions come
/// from <see cref="HomeSessionCatalog"/>, which also hold all the core work. Pure: returns data, touches no repository.
/// </summary>
public sealed class CamelotConditioning : IPlanTemplate
{
    public const string TemplateKey = "plan-v4";
    public const string TemplateName = "Camelot Conditioning";
    public const int ProgrammeWeeks = 26;

    public const string Spinning = "Spinning";
    public const string SpinningTemplateId = "213AB238";

    private const int BaseWeeks = 7;

    public string Key => TemplateKey;
    public string Name => TemplateName;

    public string Description =>
        "26 weeks: four lifting days that each finish with cardio (spin bike or stairs), a long easy ride on Saturday, " +
        "and home sessions for your hips, neck and upper back.";

    public IReadOnlyList<SuggestedPlanInputSpec> Inputs =>
    [
        new("inclineSmithTm", "Incline Smith press training max", "kg", null,
            CutTo85Nov2026.MinimumTrainingMaxKg, CutTo85Nov2026.MaximumTrainingMaxKg, Optional: true)
    ];

    public SuggestedPlanSpec Build(PlanTemplateInputs inputs)
    {
        ArgumentNullException.ThrowIfNull(inputs);
        return new SuggestedPlanSpec(
            Key,
            Name,
            Description,
            inputs.StartDate,
            ProgramVariant.FourDay,
            Exercises(inputs),
            Notes(),
            [],
            [],
            Schedule(),
            PlanV3BaseBuildTransition.WarmUpUpperRoutine(),
            PlanV3BaseBuildTransition.WarmUpLowerRoutine(),
            [],
            [],
            Phases(inputs.StartDate),
            VolumeCaps.Default,
            new WeeklyAllowances(flexibleMeals: 1, alcoholOccasions: 1),
            CardioTracks: [CardioTrackTemplates.LongRide],
            BlockSequence: [1, 2, 1, 2]);
    }

    private static IReadOnlyList<ScheduledSessionSpec> Schedule() =>
    [
        Lift(DayOfWeek.Monday, DayNumber.Day1, "Lower A", PlanV3BaseBuildTransition.WarmUpLower),
        Home(DayOfWeek.Monday, HomeSessionCatalog.Posture, "Head, neck and upper back"),
        Lift(DayOfWeek.Tuesday, DayNumber.Day2, "Upper A", PlanV3BaseBuildTransition.WarmUpUpper),
        Home(DayOfWeek.Tuesday, HomeSessionCatalog.Pelvis, "Pelvis and hips"),
        Home(DayOfWeek.Wednesday, HomeSessionCatalog.Whole, "Whole body"),
        Lift(DayOfWeek.Thursday, DayNumber.Day3, "Lower B", PlanV3BaseBuildTransition.WarmUpLower),
        Home(DayOfWeek.Thursday, HomeSessionCatalog.Posture, "Head, neck and upper back"),
        Lift(DayOfWeek.Friday, DayNumber.Day4, "Upper B", PlanV3BaseBuildTransition.WarmUpUpper),
        Home(DayOfWeek.Friday, HomeSessionCatalog.Pelvis, "Pelvis and hips"),
        new(DayOfWeek.Saturday, SessionKind.Cardio, null, null, null, "Long easy ride", CardioTrack: CardioTrackTemplates.LongRide),
        Home(DayOfWeek.Sunday, HomeSessionCatalog.Whole, "Whole body, and a long walk")
    ];

    private static ScheduledSessionSpec Lift(DayOfWeek day, DayNumber lift, string label, string warmUp) =>
        new(day, SessionKind.Lift, lift, null, null, label, warmUp);

    private static ScheduledSessionSpec Home(DayOfWeek day, string session, string label) =>
        new(day, SessionKind.Mobility, null, null, session, label);

    private static IReadOnlyList<PlanPhaseDto> Phases(DateOnly start) =>
    [
        new(PhaseType.Training, start, start.AddDays(BaseWeeks * 7 - 1),
            "Base: settle the lifts, ride the spin intervals at about 7 out of 10 for the first two weeks, and keep Friday's stairs steady.",
            Label: "Base"),
        new(PhaseType.Training, start.AddDays(BaseWeeks * 7), start.AddDays(ProgrammeWeeks * 7 - 1),
            "Build: Friday's stairs turn into hard rounds, and Saturday's ride gets longer.",
            Label: "Build",
            Changes:
            [
                "Friday's stairs move to 3-minute hard rounds on their own once you have stepped up the steady level three times",
                "If your lifts have dropped two weeks running, keep the stairs steady for now"
            ])
    ];

    private static Dictionary<string, string> Notes() => new(StringComparer.OrdinalIgnoreCase)
    {
        ["Split Squat (Dumbbell)"] = "Left first; match its weight and reps on the right",
        ["Single Arm Cable Row"] = "Left first; match its weight and reps on the right",
        ["Single Leg Press (Machine)"] = "Left first; match its weight and reps on the right",
        ["Chest Supported Y Raise (Dumbbell)"] = "Light"
    };

    private static IReadOnlyList<CreateExerciseRequest> Exercises(PlanTemplateInputs inputs) =>
    [
        // Lower A
        Lift("Pause Squat (Barbell)", "CE1054CE", DayNumber.Day1, 1, 4, 4, 6, main: true),
        Lift("Romanian Deadlift (Dumbbell)", "72CFFAD5", DayNumber.Day1, 2, 3, 8, 10),
        Lift("Split Squat (Dumbbell)", "20C1A3CB", DayNumber.Day1, 3, 2, 8, 10, perSide: true),
        Lift("Hip Abduction (Machine)", "F4B4C6EE", DayNumber.Day1, 4, 2, 12, 15),
        Lift("Standing Calf Raise (Machine)", "E05C2C38", DayNumber.Day1, 5, 3, 12, 15),
        Cardio(Spinning, SpinningTemplateId, DayNumber.Day1, 6, CardioLane.Easy, CardioLadderKind.EasySpin),

        // Upper A
        Lift("Bench Press (Dumbbell)", "3601968B", DayNumber.Day2, 1, 4, 6, 10, main: true),
        Lift("Chest Supported Incline Row (Dumbbell)", "914F3A96", DayNumber.Day2, 2, 3, 8, 10),
        Lift("Single Arm Cable Row", "D0C4A899", DayNumber.Day2, 3, 2, 10, 12, perSide: true),
        Lift("Chest Supported Y Raise (Dumbbell)", "F21D5693", DayNumber.Day2, 4, 2, 10, 15),
        Lift("Skullcrusher (Dumbbell)", "68F8A292", DayNumber.Day2, 5, 2, 10, 12),
        Lift("Bicep Curl (Dumbbell)", "37FCC2BB", DayNumber.Day2, 6, 2, 10, 12),
        Cardio(Spinning, SpinningTemplateId, DayNumber.Day2, 7, CardioLane.Hard, CardioLadderKind.SpinIntervals),

        // Lower B
        Lift("Front Squat", "5046D0A9", DayNumber.Day3, 1, 4, 5, 8, main: true),
        Lift("Hip Thrust (Machine)", "68CE0B9B", DayNumber.Day3, 2, 3, 8, 12),
        Lift("Seated Leg Curl (Machine)", "11A123F3", DayNumber.Day3, 3, 3, 10, 12),
        Lift("Single Leg Press (Machine)", "3FD83744", DayNumber.Day3, 4, 2, 10, 12, perSide: true),
        Lift("Hip Adduction (Machine)", "8BEBFED6", DayNumber.Day3, 5, 2, 12, 15),
        Cardio(Spinning, SpinningTemplateId, DayNumber.Day3, 6, CardioLane.Easy, CardioLadderKind.EasySpin),

        // Upper B
        new()
        {
            TemplateName = "Incline Bench Press (Smith Machine)",
            ExternalTemplateId = "3A6FA3D1",
            Category = ExerciseCategory.MainLift,
            ProgressionType = "Linear",
            AssignedDay = DayNumber.Day4,
            OrderInDay = 1,
            TrainingMaxValue = inputs.Get("inclineSmithTm"),
            TrainingMaxUnit = WeightUnit.Kilograms,
            TrainingMaxPending = inputs.Get("inclineSmithTm") is null,
            Tier = ProgramTier.Auxiliary,
            UseAmrap = true
        },
        Lift("Lat Pulldown Neutral Grip", "cd39c85d-7449-43b7-8722-417f5fc97e8b", DayNumber.Day4, 2, 4, 8, 12),
        Lift("Face Pull", "BE640BA0", DayNumber.Day4, 3, 3, 12, 15),
        Lift("Lateral Raise (Dumbbell)", "422B08F1", DayNumber.Day4, 4, 2, 12, 15),
        Lift("Rope Cable Curl", "234897AB", DayNumber.Day4, 5, 2, 10, 15),
        Lift("Triceps Pushdown", "93A552C6", DayNumber.Day4, 6, 2, 12, 15),
        Cardio(PlanV3BaseBuildTransition.StairMachine, PlanV3BaseBuildTransition.StairMachineTemplateId, DayNumber.Day4, 7,
            CardioLane.Hard, CardioLadderKind.SteadyStairs)
    ];

    /// <summary>Reps per set at a fixed set count (success adds weight), its starting weight confirmed after the first session.</summary>
    private static CreateExerciseRequest Lift(
        string name, string templateId, DayNumber day, int order, int sets, int repMin, int repMax, bool perSide = false, bool main = false) => new()
    {
        TemplateName = name,
        ExternalTemplateId = templateId,
        Category = main ? ExerciseCategory.MainLift : ExerciseCategory.Accessory,
        ProgressionType = "RepsPerSet",
        AssignedDay = day,
        OrderInDay = order,
        RepRangeMinimum = repMin,
        RepRangeMaximum = repMax,
        StartingSets = sets,
        TargetSets = sets,
        IsUnilateral = perSide
    };

    private static CreateExerciseRequest Cardio(string name, string templateId, DayNumber day, int order, CardioLane lane, CardioLadderKind ladder) =>
        PlanV3BaseBuildTransition.Cardio(name, templateId, day, order, lane) with { CardioLadder = ladder };
}
