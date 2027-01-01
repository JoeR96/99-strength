using A2S.Application.Common;
using A2S.Application.DTOs;
using A2S.Domain.Aggregates.Plan;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Queries.Plans;

/// <summary>Every home session done since a date, across all the person's plans, oldest first.</summary>
public sealed record GetHomeSessionHistoryQuery(DateOnly? From) : IQuery<Result<IReadOnlyList<HomeSessionLogDto>>>;

public sealed class GetHomeSessionHistoryQueryHandler : IRequestHandler<GetHomeSessionHistoryQuery, Result<IReadOnlyList<HomeSessionLogDto>>>
{
    private readonly ITrainingPlanRepository _plans;
    private readonly IMobilityRoutineRepository _routines;
    private readonly ICurrentUserService _currentUser;

    public GetHomeSessionHistoryQueryHandler(ITrainingPlanRepository plans, IMobilityRoutineRepository routines, ICurrentUserService currentUser)
    {
        _plans = plans;
        _routines = routines;
        _currentUser = currentUser;
    }

    public async Task<Result<IReadOnlyList<HomeSessionLogDto>>> Handle(GetHomeSessionHistoryQuery request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<IReadOnlyList<HomeSessionLogDto>>(user);
        }

        var routines = (await _routines.ListForUserAsync(user.Value, cancellationToken)).ToDictionary(r => r.Id);
        var plans = await _plans.ListForUserAsync(user.Value, cancellationToken);
        var logs = plans
            .SelectMany(p => p.Completions)
            .Where(c => c.Kind == SessionKind.Mobility && (request.From is null || c.Date >= request.From))
            .OrderBy(c => c.Date).ThenBy(c => c.RecordedAtUtc)
            .Select(c =>
            {
                var routine = c.MobilityRoutineId is { } id ? routines.GetValueOrDefault(id) : null;
                return new HomeSessionLogDto(c.Id.Value, c.Date, c.MobilityRoutineId?.Value, routine?.Name,
                    c.DurationMinutes ?? routine?.TargetMinutes, c.Work?.Select(w => w.ToDto()).ToList());
            })
            .ToList();
        return Result.Success<IReadOnlyList<HomeSessionLogDto>>(logs);
    }
}
