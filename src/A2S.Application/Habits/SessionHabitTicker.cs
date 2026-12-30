using A2S.Domain.Aggregates.Habits;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Common;
using A2S.Domain.Repositories;

namespace A2S.Application.Habits;

/// <summary>
/// Keeps the Workout and Mobility habits in step with the plan: a finished lift ticks Workout and a finished home
/// routine ticks Mobility, on the session's own date; taking back the day's last one unticks it. Only checkbox
/// habits the person already has are touched. Changes are staged; the calling handler saves them.
/// </summary>
public sealed class SessionHabitTicker
{
    private readonly IHabitRepository _habits;

    public SessionHabitTicker(IHabitRepository habits)
    {
        _habits = habits ?? throw new ArgumentNullException(nameof(habits));
    }

    public async Task TickAsync(UserId userId, SessionKind kind, DateOnly date, DateTimeOffset at, CancellationToken ct)
    {
        if (await FindAsync(userId, kind, ct) is not { } habit)
        {
            return;
        }

        var log = await _habits.GetLogAsync(habit.Id, date, ct);
        if (log is null)
        {
            await _habits.AddLogAsync(HabitLog.Create(habit.Id, userId, date, 1, at), ct);
        }
        else if (log.Value < 1)
        {
            log.SetValue(1, at);
            _habits.UpdateLog(log);
        }
    }

    /// <summary>Unticks the habit unless <paramref name="plan"/> still has a session of that kind on the date.</summary>
    public async Task UntickAsync(TrainingPlan plan, SessionKind kind, DateOnly date, DateTimeOffset at, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(plan);
        if (plan.Completions.Any(c => c.Kind == kind && c.Date == date) || await FindAsync(plan.UserId, kind, ct) is not { } habit)
        {
            return;
        }

        if (await _habits.GetLogAsync(habit.Id, date, ct) is { Value: > 0 } log)
        {
            log.SetValue(0, at);
            _habits.UpdateLog(log);
        }
    }

    private async Task<HabitDefinition?> FindAsync(UserId userId, SessionKind kind, CancellationToken ct)
    {
        var name = kind switch
        {
            SessionKind.Lift => "Workout",
            SessionKind.Mobility => "Mobility",
            _ => null
        };
        if (name is null)
        {
            return null;
        }

        var habits = await _habits.ListForUserAsync(userId, includeArchived: false, ct);
        return habits.FirstOrDefault(h => h.Type == HabitType.Checkbox
            && string.Equals(h.Name.Trim(), name, StringComparison.OrdinalIgnoreCase));
    }
}
