using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;

namespace A2S.Application.Services;

/// <summary>
/// Keeps the active <see cref="TrainingPlan"/> the one of the active program. Without its own plan a program has no
/// week for cardio and mobility, nowhere to record them, and no marker for Hevy to match its workouts by.
/// Changes are staged; the calling handler saves them.
/// </summary>
public sealed class ProgramPlanKeeper
{
    /// <summary>Only drawn against checkpoints, which a plan made here has none of.</summary>
    private const decimal FallbackStartWeightKg = 80m;

    private readonly ITrainingPlanRepository _plans;
    private readonly ILocalClock _clock;

    public ProgramPlanKeeper(ITrainingPlanRepository plans, ILocalClock clock)
    {
        _plans = plans ?? throw new ArgumentNullException(nameof(plans));
        _clock = clock ?? throw new ArgumentNullException(nameof(clock));
    }

    /// <summary>
    /// Makes the plan linked to <paramref name="workout"/> the active one, creating it when there is none: its
    /// lifting days spread over the week, beside the cardio and mobility of the plan it takes over from.
    /// </summary>
    public async Task FollowAsync(Workout workout, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(workout);
        var current = await _plans.GetActiveForUserAsync(workout.UserId, ct);
        if (current?.LinkedWorkoutId == workout.Id)
        {
            return;
        }

        if (current is not null)
        {
            current.Deactivate();
            _plans.Update(current);
        }

        var own = (await _plans.ListForUserAsync(workout.UserId, ct)).FirstOrDefault(p => p.LinkedWorkoutId == workout.Id);
        if (own is not null && await _plans.GetByIdAsync(own.Id, ct) is { } plan)
        {
            plan.Activate();
            _plans.Update(plan);
            return;
        }

        var kept = current?.Schedule.Where(s => s.Kind is SessionKind.Cardio or SessionKind.Mobility) ?? [];
        var created = TrainingPlan.Create(workout.UserId, workout.Name, _clock.Today(), LiftingWeek(workout.GetDaysPerWeek()).Concat(kept),
            current?.StartWeightKg ?? FallbackStartWeightKg, current?.Allowances);
        created.LinkWorkout(workout.Id);
        await _plans.AddAsync(created, ct);
    }

    /// <summary>Stops the active plan when it belongs to a program that is going away.</summary>
    public async Task ReleaseAsync(Workout workout, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(workout);
        if (await _plans.GetActiveForUserAsync(workout.UserId, ct) is { } plan && plan.LinkedWorkoutId == workout.Id)
        {
            plan.Deactivate();
            _plans.Update(plan);
        }
    }

    private static IEnumerable<ScheduledSession> LiftingWeek(int days)
    {
        DayOfWeek[] week = days switch
        {
            2 => [DayOfWeek.Monday, DayOfWeek.Thursday],
            3 => [DayOfWeek.Monday, DayOfWeek.Wednesday, DayOfWeek.Friday],
            4 => [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Thursday, DayOfWeek.Friday],
            5 => [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday],
            _ => [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday]
        };
        return week.Select((day, i) => ScheduledSession.Lift(day, (DayNumber)(i + 1), $"Day {i + 1}"));
    }
}
