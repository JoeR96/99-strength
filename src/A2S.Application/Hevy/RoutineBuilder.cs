using A2S.Application.Cardio;
using A2S.Application.Interfaces.Hevy;
using A2S.Application.SuggestedPlans;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Services;
using A2S.Domain.ValueObjects;

namespace A2S.Application.Hevy;

/// <summary>
/// Turns a scheduled session into the <see cref="HevyRoutineDraft"/> the push sends. Pure: every Hevy
/// template id is resolved beforehand (<see cref="HevyTemplateCatalogue"/>) and passed in.
/// Lifting: Mobility A drills first, then the day's exercises with their planned sets (AMRAP set as
/// <c>failure</c>), rest from <see cref="RestDefaults"/>, superset ids for paired accessories.
/// A cardio exercise on the day: warm-up, work and cool-down duration sets (<see cref="CardioBlockExercise"/>).
/// Cardio: one exercise, one set per interval (LISS: one distance/duration set). Mobility: the drills.
/// </summary>
public static class RoutineBuilder
{
    /// <param name="prefix">The plan's marker, so the pull knows its own workouts; the program's name when there is no plan.</param>
    public static string LiftTitle(string prefix, int week, string label) => $"{prefix} · W{week} {label}";

    public static string SlotTitle(string prefix, string label) => $"{prefix} · {label}";

    public static HevyRoutineDraft Lift(
        string title,
        int? folderId,
        Workout workout,
        DayNumber day,
        WeekParameters week,
        MobilityRoutine? warmUp,
        IReadOnlyDictionary<string, string> drillTemplates,
        IReadOnlyDictionary<ExerciseId, string> exerciseTemplates,
        IReadOnlyList<SupersetSpec> supersets,
        IReadOnlyDictionary<string, string> exerciseNotes)
    {
        ArgumentNullException.ThrowIfNull(workout);
        ArgumentNullException.ThrowIfNull(week);
        ArgumentNullException.ThrowIfNull(drillTemplates);
        ArgumentNullException.ThrowIfNull(exerciseTemplates);
        ArgumentNullException.ThrowIfNull(supersets);
        ArgumentNullException.ThrowIfNull(exerciseNotes);

        var exercises = new List<HevyRoutineExerciseDraft>();
        if (warmUp is not null)
        {
            exercises.AddRange(DrillExercises(warmUp, drillTemplates));
        }

        var templateWeek = workout.GetTemplateWeek(workout.CurrentWeek);
        var blockType = workout.GetBlockType(workout.CurrentWeek);
        var pairs = supersets.Where(s => s.Day == day).ToList();

        foreach (var exercise in workout.GetExercisesForDay(day))
        {
            if (!exerciseTemplates.TryGetValue(exercise.Id, out var templateId))
            {
                throw new InvalidOperationException($"No Hevy template resolved for exercise '{exercise.Name}'");
            }

            // A cardio exercise: the same shape as a cardio track (warm-up, work, cool-down), its block text in the notes.
            if (exercise.Progression.CalculateCardioBlock() is { } block)
            {
                exercises.Add(CardioBlockExercise(templateId, block));
                continue;
            }

            var planned = exercise.CalculatePlannedSets(templateWeek, blockType).ToList();
            // The exercise's own superset group wins; the plan spec's pairs cover workouts made before groups existed.
            var supersetId = exercise.SupersetGroup ?? SupersetIdFor(exercise.Name, pairs);
            var rest = exercise.Category == ExerciseCategory.MainLift
                ? RestDefaults.MainLiftSeconds
                : supersetId is null ? RestDefaults.AccessorySeconds : RestDefaults.SupersetSeconds;

            var notes = new List<string>();
            var progressionNote = ExerciseNoteBuilder.Build(exercise, week, planned);
            if (!string.IsNullOrWhiteSpace(progressionNote))
            {
                notes.Add(progressionNote);
            }

            if (exerciseNotes.TryGetValue(exercise.Name, out var briefNote) && !string.IsNullOrWhiteSpace(briefNote))
            {
                notes.Add(briefNote);
            }

            notes.AddRange(SideNotes(exercise));

            exercises.Add(new HevyRoutineExerciseDraft
            {
                ExerciseTemplateId = templateId,
                SupersetId = supersetId,
                RestSeconds = rest,
                Notes = notes.Count == 0 ? null : string.Join(" | ", notes),
                Sets = WithExtraSet(exercise, planned.Select(set =>
                {
                    var kg = Math.Round(set.Weight.ConvertTo(WeightUnit.Kilograms).Value, 2);
                    return new HevySetDraft
                    {
                        Type = set.IsAmrap ? HevySetTypes.Failure : HevySetTypes.Normal,
                        WeightKg = kg > 0 ? kg : null,
                        Reps = set.TargetReps
                    };
                }).ToList())
            });
        }

        return new HevyRoutineDraft { Title = title, FolderId = folderId, Exercises = exercises };
    }

    public static HevyRoutineDraft Cardio(string title, int? folderId, CardioProtocol protocol, string templateId)
    {
        ArgumentNullException.ThrowIfNull(protocol);
        ArgumentException.ThrowIfNullOrWhiteSpace(templateId);

        var sets = protocol.Kind == CardioProtocolKind.Liss
            ? [new HevySetDraft { Type = HevySetTypes.Normal, DurationSeconds = protocol.Intervals.Sum(i => i.Seconds) }]
            : protocol.Intervals.Select(i => new HevySetDraft { Type = HevySetTypes.Normal, DurationSeconds = i.Seconds }).ToList();

        var sequence = string.Join(" · ", protocol.Intervals.Select(i => $"{i.Label} {Clock(i.Seconds)} ({EffortWord(i.Effort)})"));
        var notes = string.IsNullOrWhiteSpace(protocol.Notes) ? sequence : $"{protocol.Notes} | {sequence}";

        return new HevyRoutineDraft
        {
            Title = title,
            FolderId = folderId,
            Notes = protocol.Name,
            Exercises =
            [
                new HevyRoutineExerciseDraft { ExerciseTemplateId = templateId, RestSeconds = 0, Notes = notes, Sets = sets }
            ]
        };
    }

    /// <summary>
    /// A cardio track as one routine exercise on its built-in Hevy template: one duration set per
    /// interval round (work then easy), or one set for continuous work; the prescription and machine
    /// setting go in the notes because a Hevy set cannot carry them.
    /// </summary>
    public static HevyRoutineExerciseDraft TrackExercise(CardioTrack track)
    {
        ArgumentNullException.ThrowIfNull(track);
        var p = track.Prescription;
        IEnumerable<int> work;
        if (p.WorkSeconds is { } workSeconds && p.RestSeconds is { } rest && p.Volume is { } rounds)
        {
            work = Enumerable.Range(0, (int)rounds).SelectMany(_ => new[] { workSeconds, rest }).Where(seconds => seconds > 0);
        }
        else
        {
            var continuous = p.HasSegments ? (int)Math.Ceiling(p.WorkMinutes) * 60 : p.Minutes * 60;
            work = [Math.Max(60, continuous)];
        }

        var sets = CardioSets(p.WarmUp?.Minutes, work, p.CoolDown?.Minutes);

        var notes = new List<string> { $"{track.Name}: {p.Text}" };
        if (!string.IsNullOrWhiteSpace(p.Note))
        {
            notes.Add(p.Note!);
        }

        if (track.SessionsToStepUp > 0)
        {
            notes.Add($"{track.SessionsToStepUp} more good session(s) to step up");
        }

        return new HevyRoutineExerciseDraft
        {
            ExerciseTemplateId = HevyTemplateCatalogue.BuiltInTemplateFor(track),
            RestSeconds = 0,
            Notes = string.Join(" | ", notes),
            Sets = sets
        };
    }

    /// <summary>
    /// A cardio exercise's block as one routine exercise: warm-up, one set per hard round (or one work set), cool-down;
    /// no rest. The levels and recoveries are in the notes because a Hevy set cannot carry them.
    /// </summary>
    private static HevyRoutineExerciseDraft CardioBlockExercise(string templateId, PlannedCardioBlock block)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(templateId);
        ArgumentNullException.ThrowIfNull(block);
        IEnumerable<int> work = block.Intervals is { } intervals
            ? Enumerable.Repeat(intervals.HardMinutes * 60, intervals.Rounds)
            : [Math.Max(60, block.WorkMinutes * 60)];

        return new HevyRoutineExerciseDraft
        {
            ExerciseTemplateId = templateId,
            RestSeconds = 0,
            Notes = CardioHevyNote.For(block),
            Sets = CardioSets(block.WarmUp?.Minutes, work, block.CoolDown?.Minutes, HevySetTypes.Warmup)
        };
    }

    /// <summary>
    /// The shape every cardio routine exercise shares: a fixed warm-up set, the work sets, then a cool-down set (typed
    /// <c>warmup</c> for a cardio exercise, as its posted workout is; a track keeps <c>normal</c>).
    /// </summary>
    private static List<HevySetDraft> CardioSets(int? warmUpMinutes, IEnumerable<int> workSeconds, int? coolDownMinutes, string coolDownType = HevySetTypes.Normal)
    {
        var sets = new List<HevySetDraft>();
        if (warmUpMinutes is { } warmUp)
        {
            sets.Add(new HevySetDraft { Type = HevySetTypes.Warmup, DurationSeconds = warmUp * 60 });
        }

        sets.AddRange(workSeconds.Select(seconds => new HevySetDraft { Type = HevySetTypes.Normal, DurationSeconds = seconds }));

        if (coolDownMinutes is { } coolDown)
        {
            sets.Add(new HevySetDraft { Type = coolDownType, DurationSeconds = coolDown * 60 });
        }

        return sets;
    }

    /// <summary>A cardio slot that points at a track: one exercise, the track's prescription.</summary>
    public static HevyRoutineDraft Track(string title, int? folderId, CardioTrack track) => new()
    {
        Title = title,
        FolderId = folderId,
        Notes = track.Prescription.Title,
        Exercises = [TrackExercise(track)]
    };

    /// <summary>Appends finishers as the last exercises of a lift routine.</summary>
    public static HevyRoutineDraft WithFinishers(HevyRoutineDraft draft, IEnumerable<CardioTrack> finishers)
    {
        ArgumentNullException.ThrowIfNull(draft);
        var extra = finishers.Select(TrackExercise).ToList();
        return extra.Count == 0 ? draft : draft with { Exercises = draft.Exercises.Concat(extra).ToList() };
    }

    public static HevyRoutineDraft Mobility(string title, int? folderId, MobilityRoutine routine, IReadOnlyDictionary<string, string> drillTemplates)
    {
        ArgumentNullException.ThrowIfNull(routine);
        return new HevyRoutineDraft
        {
            Title = title,
            FolderId = folderId,
            Notes = $"{routine.Name} · {routine.TargetMinutes} min",
            Exercises = DrillExercises(routine, drillTemplates)
        };
    }

    /// <summary>One routine exercise per drill: sets × dose, timed drills as duration sets, the rest as reps.</summary>
    public static List<HevyRoutineExerciseDraft> DrillExercises(MobilityRoutine routine, IReadOnlyDictionary<string, string> drillTemplates)
    {
        ArgumentNullException.ThrowIfNull(routine);
        ArgumentNullException.ThrowIfNull(drillTemplates);

        var result = new List<HevyRoutineExerciseDraft>();
        foreach (var drill in routine.Drills)
        {
            if (!drillTemplates.TryGetValue(drill.Name, out var templateId))
            {
                throw new InvalidOperationException($"No Hevy template resolved for drill '{drill.Name}'");
            }

            var setCount = drill.Sets + (drill.ExtraSetSide == SideBias.None ? 0 : 1);
            var set = drill.Dose.Unit == DoseUnit.Seconds
                ? new HevySetDraft { Type = HevySetTypes.Normal, DurationSeconds = drill.Dose.Amount }
                : new HevySetDraft { Type = HevySetTypes.Normal, Reps = drill.Dose.Amount };

            result.Add(new HevyRoutineExerciseDraft
            {
                ExerciseTemplateId = templateId,
                RestSeconds = 0,
                Notes = DrillNote(drill),
                Sets = Enumerable.Repeat(set, setCount).ToList()
            });
        }

        return result;
    }

    /// <summary>"2 × 5 breaths each side, extra set left · cue". What the Hevy set cannot say on its own.</summary>
    public static string DrillNote(MobilityDrill drill)
    {
        ArgumentNullException.ThrowIfNull(drill);

        var dose = drill.Dose.Unit switch
        {
            DoseUnit.Seconds => $"{drill.Dose.Amount} s",
            DoseUnit.Breaths => $"{drill.Dose.Amount} breaths",
            _ => $"{drill.Dose.Amount} reps"
        };

        var parts = new List<string> { $"{drill.Sets} × {dose}{(drill.PerSide ? " each side" : string.Empty)}" };
        if (drill.ExtraSetSide != SideBias.None)
        {
            parts.Add($"extra set {drill.ExtraSetSide.ToString().ToLowerInvariant()}");
        }

        var head = string.Join(", ", parts);
        var tail = new List<string>();
        if (drill.Cues is not null)
        {
            tail.Add(drill.Cues);
        }

        if (drill.StandingAlternative is not null)
        {
            tail.Add($"Standing: {drill.StandingAlternative}");
        }

        return tail.Count == 0 ? head : $"{head} · {string.Join(" · ", tail)}";
    }

    /// <summary>"Left side first" for unilateral work; "Extra set: left" when the exercise has one.</summary>
    public static IEnumerable<string> SideNotes(Exercise exercise)
    {
        ArgumentNullException.ThrowIfNull(exercise);
        if (exercise.IsUnilateral())
        {
            yield return "Left side first";
        }

        if (exercise.ExtraSetSide != ExtraSetSide.None)
        {
            yield return $"Extra set: {exercise.ExtraSetSide.ToString().ToLowerInvariant()}";
        }
    }

    /// <summary>The bonus set is a copy of the last normal set, added after the planned ones.</summary>
    private static List<HevySetDraft> WithExtraSet(Exercise exercise, List<HevySetDraft> sets)
    {
        if (exercise.ExtraSetSide == ExtraSetSide.None || sets.Count == 0)
        {
            return sets;
        }

        sets.Add(sets[^1] with { Type = HevySetTypes.Normal });
        return sets;
    }

    private static int? SupersetIdFor(string exerciseName, IReadOnlyList<SupersetSpec> pairs)
    {
        for (var i = 0; i < pairs.Count; i++)
        {
            if (string.Equals(pairs[i].First, exerciseName, StringComparison.OrdinalIgnoreCase)
                || string.Equals(pairs[i].Second, exerciseName, StringComparison.OrdinalIgnoreCase))
            {
                return i;
            }
        }

        return null;
    }

    private static string Clock(int seconds) => $"{seconds / 60}:{seconds % 60:00}";

    private static string EffortWord(CardioEffort effort) => effort switch
    {
        CardioEffort.WarmUp => "warm-up",
        CardioEffort.Work => "work",
        CardioEffort.Recovery => "recovery",
        CardioEffort.CoolDown => "cool-down",
        _ => "easy"
    };
}
