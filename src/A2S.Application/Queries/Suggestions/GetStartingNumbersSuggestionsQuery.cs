using A2S.Application.Common;
using A2S.Application.Hevy;
using A2S.Application.Interfaces.Hevy;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using A2S.Domain.Services;
using MediatR;

namespace A2S.Application.Queries.Suggestions;

/// <summary>
/// Suggested starting numbers for a workout's pending exercises (A2S2 lifts without a training max,
/// reps-per-set exercises without a starting weight), estimated from the person's Hevy history.
/// </summary>
public sealed record GetStartingNumbersSuggestionsQuery(Guid WorkoutId) : IQuery<Result<StartingNumbersSuggestionsDto>>;

/// <summary><c>HevyStatus</c>: <c>ok</c>, <c>noKey</c> or <c>unavailable</c>; the UI falls back to manual input.</summary>
public sealed record StartingNumbersSuggestionsDto(
    string HevyStatus,
    string? HevyMessage,
    IReadOnlyList<StartingNumberItemDto> Items);

/// <summary>One pending exercise. <c>Kind</c> is <c>TrainingMax</c> or <c>StartingWeight</c>; <c>MatchedBy</c> is <c>templateId</c>, <c>title</c>, <c>catalogueName</c> or null.</summary>
public sealed record StartingNumberItemDto(
    Guid ExerciseId,
    string ExerciseName,
    string Kind,
    string? MatchedBy,
    StartingNumberSuggestionDto? Suggestion);

public sealed record StartingNumberSuggestionDto(
    decimal ValueKg,
    decimal EstimatedOneRepMaxKg,
    DateOnly SetDate,
    decimal SetWeightKg,
    int SetReps,
    DateOnly WindowStart,
    DateOnly WindowEnd,
    bool Stale,
    int StalePenaltyPercent,
    string Reason)
{
    public static StartingNumberSuggestionDto From(StartingNumberSuggestion s) => new(
        s.ValueKg,
        s.Evidence.EstimatedOneRepMaxKg,
        s.Evidence.Set.Date,
        s.Evidence.Set.WeightKg,
        s.Evidence.Set.Reps,
        s.Evidence.WindowStart,
        s.Evidence.WindowEnd,
        s.Stale,
        s.StalePenaltyPercent,
        s.Reason);
}

public sealed class GetStartingNumbersSuggestionsQueryHandler
    : IRequestHandler<GetStartingNumbersSuggestionsQuery, Result<StartingNumbersSuggestionsDto>>
{
    private readonly IWorkoutRepository _workouts;
    private readonly ICurrentUserService _currentUser;
    private readonly HevyStrengthHistory _history;
    private readonly HevyTemplateCatalogue _catalogue;
    private readonly ILocalClock _clock;

    public GetStartingNumbersSuggestionsQueryHandler(
        IWorkoutRepository workouts,
        ICurrentUserService currentUser,
        HevyStrengthHistory history,
        HevyTemplateCatalogue catalogue,
        ILocalClock clock)
    {
        _workouts = workouts ?? throw new ArgumentNullException(nameof(workouts));
        _currentUser = currentUser ?? throw new ArgumentNullException(nameof(currentUser));
        _history = history ?? throw new ArgumentNullException(nameof(history));
        _catalogue = catalogue ?? throw new ArgumentNullException(nameof(catalogue));
        _clock = clock ?? throw new ArgumentNullException(nameof(clock));
    }

    public async Task<Result<StartingNumbersSuggestionsDto>> Handle(
        GetStartingNumbersSuggestionsQuery request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.GetUserId();
        if (userId is null)
        {
            return Result.Failure<StartingNumbersSuggestionsDto>("User must be authenticated.", ErrorCode.Unauthenticated);
        }

        var workout = await _workouts.GetByIdAsync(new WorkoutId(request.WorkoutId), cancellationToken);
        if (workout is null || workout.UserId != userId.Value)
        {
            return Result.Failure<StartingNumbersSuggestionsDto>("Workout not found.", ErrorCode.NotFound);
        }

        var pending = workout.Exercises
            .Where(e => e.IsTrainingMaxPending || e.Progression is RepsPerSetStrategy { IsWeightPending: true })
            .OrderBy(e => e.AssignedDay)
            .ThenBy(e => e.OrderInDay)
            .ToList();
        if (pending.Count == 0)
        {
            return Result.Success(new StartingNumbersSuggestionsDto("ok", null, []));
        }

        var history = await _history.LoadAsync(userId.Value, cancellationToken);
        var templateLinks = await _catalogue.TemplateIdsAsync(userId.Value, cancellationToken);
        var today = _clock.Today();

        var items = pending.Select(exercise =>
        {
            var (matchedBy, sets) = HevySets.For(exercise.Name, exercise.ExternalTemplateId, history.Workouts, templateLinks, _clock);
            var suggestion = exercise.Progression is RepsPerSetStrategy rps
                ? TrainingMaxSuggester.ForStartingWeight(sets, today, rps.Equipment, rps.RepRange)
                : TrainingMaxSuggester.ForTrainingMax(sets, today);
            return new StartingNumberItemDto(
                exercise.Id.Value,
                exercise.Name,
                exercise.Progression is RepsPerSetStrategy ? nameof(StartingNumberKind.StartingWeight) : nameof(StartingNumberKind.TrainingMax),
                sets.Count == 0 ? null : matchedBy,
                suggestion is null ? null : StartingNumberSuggestionDto.From(suggestion));
        }).ToList();

        return Result.Success(new StartingNumbersSuggestionsDto(HevySets.StatusText(history.Status), history.Message, items));
    }
}
