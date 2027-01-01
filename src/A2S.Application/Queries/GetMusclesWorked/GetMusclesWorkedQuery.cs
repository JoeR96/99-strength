using A2S.Application.Common;
using A2S.Application.Services;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Queries.GetMusclesWorked;

/// <summary>What the active plan trains, lift by lift, and what every session since <paramref name="From"/> trained.</summary>
public sealed record GetMusclesWorkedQuery(DateOnly From) : IQuery<Result<MusclesWorkedDto>>;

/// <param name="Lifts">The active plan's lifts; empty without an active plan.</param>
/// <param name="Sessions">Finished gym sessions of every plan, oldest first.</param>
public sealed record MusclesWorkedDto(IReadOnlyList<LiftMusclesDto> Lifts, IReadOnlyList<SessionMusclesDto> Sessions);

/// <param name="Sets">Working sets planned in the program's current week.</param>
/// <param name="Main">Muscle that counts every set.</param>
/// <param name="Helps">Muscles that count half of each set.</param>
public sealed record LiftMusclesDto(Guid ExerciseId, string Name, int Day, int Sets, string Main, IReadOnlyList<string> Helps);

/// <param name="Sets">Sets done per muscle: 1 for the main muscle, half for each one that helps.</param>
public sealed record SessionMusclesDto(DateTime CompletedAt, IReadOnlyDictionary<string, decimal> Sets);

public sealed class GetMusclesWorkedQueryHandler : IRequestHandler<GetMusclesWorkedQuery, Result<MusclesWorkedDto>>
{
    private const decimal HelpingShare = 0.5m;

    private readonly IWorkoutRepository _workouts;
    private readonly ICurrentUserService _currentUser;
    private readonly DayBudgetCalculator _calculator;

    public GetMusclesWorkedQueryHandler(IWorkoutRepository workouts, ICurrentUserService currentUser, DayBudgetCalculator calculator)
    {
        _workouts = workouts ?? throw new ArgumentNullException(nameof(workouts));
        _currentUser = currentUser ?? throw new ArgumentNullException(nameof(currentUser));
        _calculator = calculator ?? throw new ArgumentNullException(nameof(calculator));
    }

    public async Task<Result<MusclesWorkedDto>> Handle(GetMusclesWorkedQuery request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.GetUserId();
        if (userId == null)
        {
            return Result.Failure<MusclesWorkedDto>("User must be authenticated.", ErrorCode.Unauthenticated);
        }

        var lookup = await _calculator.BuildLookupAsync(cancellationToken);
        (string Primary, IReadOnlyList<string> Secondary)? MusclesOf(Exercise e) => lookup(e.ExternalTemplateId) ?? lookup(e.Name);

        var active = await _workouts.GetActiveWorkoutAsync(userId.Value, cancellationToken);
        var lifts = active is null ? [] : PlannedLifts(active, MusclesOf);

        // A day early, so a session near midnight isn't lost to the server's clock; the app groups them by its own weeks.
        var since = request.From.AddDays(-1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var all = await _workouts.GetAllAsync(userId.Value, cancellationToken);
        var sessions = all
            .SelectMany(w => SessionsSince(w, since, MusclesOf))
            .OrderBy(s => s.CompletedAt)
            .ToList();

        return Result.Success(new MusclesWorkedDto(lifts, sessions));
    }

    private static List<LiftMusclesDto> PlannedLifts(Workout workout, Func<Exercise, (string Primary, IReadOnlyList<string> Secondary)?> musclesOf)
    {
        var week = DayBudgetCalculator.CurrentWeekOf(workout);
        var templateWeek = workout.GetTemplateWeek(week);
        var block = workout.GetBlockType(week);
        var lifts = new List<LiftMusclesDto>();
        foreach (var e in workout.Exercises.OrderBy(e => e.AssignedDay).ThenBy(e => e.OrderInDay))
        {
            var sets = e.CalculatePlannedSets(templateWeek, block).Count();
            if (sets > 0 && musclesOf(e) is { } muscles)
            {
                lifts.Add(new LiftMusclesDto(e.Id.Value, e.Name, (int)e.AssignedDay, sets, muscles.Primary, muscles.Secondary));
            }
        }

        return lifts;
    }

    private static IEnumerable<SessionMusclesDto> SessionsSince(
        Workout workout,
        DateTime since,
        Func<Exercise, (string Primary, IReadOnlyList<string> Secondary)?> musclesOf)
    {
        var exercises = workout.Exercises.ToDictionary(e => e.Id);
        // Archived: done before the program was restarted from week 1.
        foreach (var activity in workout.ArchivedActivities.Concat(workout.CompletedActivities).Where(a => a.CompletedAt >= since))
        {
            var sets = new Dictionary<string, decimal>();
            foreach (var performance in activity.Performances.Where(p => p.CompletedSets.Count > 0))
            {
                if (!exercises.TryGetValue(performance.ExerciseId, out var exercise) || musclesOf(exercise) is not { } muscles)
                {
                    continue;
                }

                sets[muscles.Primary] = sets.GetValueOrDefault(muscles.Primary) + performance.CompletedSets.Count;
                foreach (var helper in muscles.Secondary)
                {
                    sets[helper] = sets.GetValueOrDefault(helper) + (performance.CompletedSets.Count * HelpingShare);
                }
            }

            yield return new SessionMusclesDto(activity.CompletedAt, sets);
        }
    }
}
