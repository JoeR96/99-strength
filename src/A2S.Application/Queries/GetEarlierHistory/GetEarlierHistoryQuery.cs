using A2S.Application.Common;
using A2S.Application.DTOs;
using A2S.Application.Queries.GetWorkoutHistory;
using A2S.Domain.Common;
using A2S.Domain.Enums;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Queries.GetEarlierHistory;

/// <summary>Logged history of every plan but the active one, newest first, so progress carries over to a new plan.</summary>
public sealed record GetEarlierHistoryQuery : IQuery<Result<IReadOnlyList<WorkoutHistoryDto>>>;

public sealed class GetEarlierHistoryQueryHandler : IRequestHandler<GetEarlierHistoryQuery, Result<IReadOnlyList<WorkoutHistoryDto>>>
{
    private readonly IWorkoutRepository _workouts;
    private readonly ICurrentUserService _currentUser;

    public GetEarlierHistoryQueryHandler(IWorkoutRepository workouts, ICurrentUserService currentUser)
    {
        _workouts = workouts ?? throw new ArgumentNullException(nameof(workouts));
        _currentUser = currentUser ?? throw new ArgumentNullException(nameof(currentUser));
    }

    public async Task<Result<IReadOnlyList<WorkoutHistoryDto>>> Handle(GetEarlierHistoryQuery request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.GetUserId();
        if (userId == null)
        {
            return Result.Failure<IReadOnlyList<WorkoutHistoryDto>>("User must be authenticated.", ErrorCode.Unauthenticated);
        }

        var all = await _workouts.GetAllAsync(userId.Value, cancellationToken);
        IReadOnlyList<WorkoutHistoryDto> earlier = all
            .Where(w => w.Status != WorkoutStatus.Active && w.CompletedActivities.Count > 0)
            .OrderByDescending(w => w.CompletedActivities.Max(a => a.CompletedAt))
            .Select(GetWorkoutHistoryQueryHandler.MapToHistoryDto)
            .ToList();
        return Result.Success(earlier);
    }
}
