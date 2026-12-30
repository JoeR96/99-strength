using A2S.Application.Interfaces.Hevy;
using A2S.Domain.Aggregates.HevySync;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;

namespace A2S.Application.Hevy;

/// <summary>Where a pulled Hevy workout belongs in the plan, or why it does not.</summary>
public abstract record MatchResult
{
    /// <summary>The session the workout completes, on the local date it was done.</summary>
    public sealed record Matched(ScheduledSession Session, DateOnly Date, string How) : MatchResult;

    public sealed record Unmatched(string Reason, DateOnly Date) : MatchResult;

    /// <summary>The person's own workout, nothing to do with this plan.</summary>
    public sealed record NotFromPlan(DateOnly Date) : MatchResult;
}

/// <summary>
/// Pure matching of a Hevy workout to a scheduled session. Only workouts that belong to the active plan count:
/// (1) the workout's <c>routine_id</c> is one the app pushed for this plan, so its link says which session; or
/// (2) its title starts with the plan's marker (<see cref="HevyLocalKeys.PlanMarker"/>) and names the session.
/// The session may be any of the week's, because the plan runs in order rather than by weekday. Everything else the
/// person logs in Hevy is <see cref="MatchResult.NotFromPlan"/>: not stored, not matched, not asked about.
/// The local date comes from <see cref="ILocalClock"/>, so a 23:30Z finish on a BST Friday is Saturday.
/// </summary>
public static class WorkoutMatcher
{
    /// <summary>Whether the workout came from a routine this plan sent to Hevy, or carries the plan's marker.</summary>
    public static bool BelongsTo(string? routineId, string? title, TrainingPlan plan, IReadOnlyList<HevyLink> routineLinks)
    {
        ArgumentNullException.ThrowIfNull(plan);
        ArgumentNullException.ThrowIfNull(routineLinks);
        return RoutineKeyOf(routineId, plan, routineLinks) is not null || HevyLocalKeys.HasPlanMarker(title, plan.Id);
    }

    /// <param name="workout">The Hevy workout as pulled.</param>
    /// <param name="plan">The user's active plan.</param>
    /// <param name="routineLinks">The user's <see cref="HevyLinkKind.Routine"/> links.</param>
    /// <param name="clock">Turns the workout's start into a local date.</param>
    public static MatchResult Match(HevyWorkout workout, TrainingPlan plan, IReadOnlyList<HevyLink> routineLinks, ILocalClock clock)
    {
        ArgumentNullException.ThrowIfNull(workout);
        ArgumentNullException.ThrowIfNull(clock);

        var date = clock.ToLocalDate(workout.StartTime);
        if (!BelongsTo(workout.RoutineId, workout.Title, plan, routineLinks))
        {
            return new MatchResult.NotFromPlan(date);
        }

        if (date < plan.StartDate)
        {
            return new MatchResult.Unmatched("before the plan started", date);
        }

        // That day's sessions first: two slots of the week can share a routine or a label.
        var candidates = plan.SessionsOn(date).Concat(plan.Schedule).Where(s => s.Kind != SessionKind.Rest).ToList();

        // (1) A routine the app pushed: the link's key names the session.
        if (RoutineKeyOf(workout.RoutineId, plan, routineLinks) is { } key && candidates.FirstOrDefault(key.Describes) is { } linked)
        {
            return new MatchResult.Matched(linked, date, "routine");
        }

        // (2) The title names the session. The longest label wins, so "Upper A2" is not taken for "Upper A".
        var named = candidates
            .Where(s => workout.Title.Contains(s.Label, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(s => s.Label.Length)
            .FirstOrDefault();
        return named is not null
            ? new MatchResult.Matched(named, date, "title")
            : new MatchResult.Unmatched("its session is no longer in the plan", date);
    }

    private static ParsedRoutineKey? RoutineKeyOf(string? routineId, TrainingPlan plan, IReadOnlyList<HevyLink> routineLinks)
    {
        if (string.IsNullOrEmpty(routineId))
        {
            return null;
        }

        var link = routineLinks.FirstOrDefault(l => string.Equals(l.HevyId, routineId, StringComparison.Ordinal));
        return link is not null && HevyLocalKeys.TryParseRoutine(link.LocalKey, out var key) && key.PlanId == plan.Id ? key : null;
    }

    /// <summary>The Hevy template id a planned exercise appears under: its library id, or its custom template's link.</summary>
    public static string? HevyTemplateIdFor(Exercise exercise, IReadOnlyDictionary<string, string> templateLinks) =>
        HevyTemplateIdFor(exercise.ExternalTemplateId, templateLinks);

    public static string? HevyTemplateIdFor(string externalTemplateId, IReadOnlyDictionary<string, string> templateLinks)
    {
        if (!HevyTemplateCatalogue.IsCustom(externalTemplateId))
        {
            return externalTemplateId;
        }

        var key = HevyTemplateCatalogue.ExerciseTemplateKey(externalTemplateId);
        return templateLinks.FirstOrDefault(pair => string.Equals(pair.Value, key, StringComparison.Ordinal)).Key;
    }
}
