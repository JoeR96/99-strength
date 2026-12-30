using A2S.Domain.Aggregates.Habits;

namespace A2S.Application.Habits;

/// <summary>
/// Habits that log themselves: Workout and Mobility from finished sessions, Focus sessions from Terran CC's
/// pomodoro. They are not due every day (rest days, weekends), so they never count towards the streak.
/// </summary>
public static class AutomaticHabits
{
    public const string Workout = "Workout";
    public const string Mobility = "Mobility";
    public const string FocusSessions = "Focus sessions";

    public static bool Includes(HabitDefinition habit)
    {
        ArgumentNullException.ThrowIfNull(habit);
        return habit.Type switch
        {
            HabitType.Checkbox => IsNamed(habit, Workout) || IsNamed(habit, Mobility),
            HabitType.Counter => IsNamed(habit, FocusSessions),
            _ => false
        };
    }

    public static bool IsNamed(HabitDefinition habit, string name)
    {
        ArgumentNullException.ThrowIfNull(habit);
        return string.Equals(habit.Name.Trim(), name, StringComparison.OrdinalIgnoreCase);
    }
}
