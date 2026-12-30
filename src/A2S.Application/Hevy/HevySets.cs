using A2S.Application.Common;
using A2S.Application.Interfaces.Hevy;
using A2S.Domain.Common;
using A2S.Domain.Services;

namespace A2S.Application.Hevy;

/// <summary>Finds an exercise's logged sets in a person's Hevy workouts, for starting-number suggestions.</summary>
internal static class HevySets
{
    /// <summary>By Hevy template id first, then exact title, then the catalogue name of a custom exercise.</summary>
    public static (string? MatchedBy, List<DatedSet> Sets) For(
        string name,
        string externalTemplateId,
        IReadOnlyList<HevyWorkout> workouts,
        IReadOnlyDictionary<string, string> templateLinks,
        ILocalClock clock)
    {
        var templateId = WorkoutMatcher.HevyTemplateIdFor(externalTemplateId, templateLinks);
        if (!string.IsNullOrWhiteSpace(templateId))
        {
            var byId = Collect(workouts, e => string.Equals(e.ExerciseTemplateId, templateId, StringComparison.Ordinal), clock);
            if (byId.Count > 0)
            {
                return ("templateId", byId);
            }
        }

        var byTitle = Collect(workouts, e => string.Equals(e.Title?.Trim(), name.Trim(), StringComparison.OrdinalIgnoreCase), clock);
        if (byTitle.Count > 0)
        {
            return ("title", byTitle);
        }

        if (HevyTemplateCatalogue.IsCustom(externalTemplateId))
        {
            var catalogueName = externalTemplateId[(externalTemplateId.IndexOf(':') + 1)..].Trim();
            var byCatalogue = Collect(workouts, e => string.Equals(e.Title?.Trim(), catalogueName, StringComparison.OrdinalIgnoreCase), clock);
            if (byCatalogue.Count > 0)
            {
                return ("catalogueName", byCatalogue);
            }
        }

        return (null, []);
    }

    public static string StatusText(HevyHistoryStatus status) => status switch
    {
        HevyHistoryStatus.NoKey => "noKey",
        HevyHistoryStatus.Unavailable => "unavailable",
        _ => "ok"
    };

    private static List<DatedSet> Collect(IReadOnlyList<HevyWorkout> workouts, Func<HevyWorkoutExercise, bool> matches, ILocalClock clock) =>
        workouts
            .SelectMany(w => w.Exercises.Where(matches).SelectMany(e => e.Sets.Select(s => (w.StartTime, Set: s))))
            .Where(x => x.Set.WeightKg is > 0 && x.Set.Reps is > 0)
            .Select(x => new DatedSet(
                clock.ToLocalDate(x.StartTime),
                x.Set.WeightKg!.Value,
                x.Set.Reps!.Value,
                IsWarmup: !HevySetTypes.IsWorking(x.Set.Type)))
            .ToList();
}
