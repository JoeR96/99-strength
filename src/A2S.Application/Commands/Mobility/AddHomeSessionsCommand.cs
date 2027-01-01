using A2S.Application.Common;
using A2S.Application.DTOs;
using A2S.Application.Mobility;
using A2S.Application.Sync;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Sync;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Commands.Mobility;

/// <summary>Gives the person any built-in home session they don't have yet, and returns all their routines. Safe to repeat.</summary>
[ChangesSyncArea(SyncArea.Mobility)]
public sealed record AddHomeSessionsCommand : ICommand<Result<IReadOnlyList<MobilityRoutineDto>>>;

public sealed class AddHomeSessionsCommandHandler : IRequestHandler<AddHomeSessionsCommand, Result<IReadOnlyList<MobilityRoutineDto>>>
{
    private readonly IMobilityRoutineRepository _routines;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;

    public AddHomeSessionsCommandHandler(IMobilityRoutineRepository routines, IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    {
        _routines = routines;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
    }

    public async Task<Result<IReadOnlyList<MobilityRoutineDto>>> Handle(AddHomeSessionsCommand request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<IReadOnlyList<MobilityRoutineDto>>(user);
        }

        var all = (await _routines.ListForUserAsync(user.Value, cancellationToken)).ToList();
        var have = all.Select(r => r.HomeSessionKey).ToHashSet();
        foreach (var (key, spec) in HomeSessionCatalog.Sessions.Where(s => !have.Contains(s.Key)))
        {
            var routine = MobilityRoutine.Create(user.Value, spec.Name, spec.TargetMinutes, spec.Drills.Select(d => d.ToDomain()),
                spec.Kind ?? MobilityRoutineKind.Stretch, homeSessionKey: key);
            await _routines.AddAsync(routine, cancellationToken);
            all.Add(routine);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success<IReadOnlyList<MobilityRoutineDto>>(all.Select(r => r.ToDto()).ToList());
    }
}
