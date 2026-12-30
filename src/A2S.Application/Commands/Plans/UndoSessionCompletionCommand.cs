using A2S.Domain.Aggregates.Sync;
using A2S.Application.Sync;
using A2S.Application.Common;
using A2S.Application.Habits;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Commands.Plans;

/// <summary>Removes a recorded session completion.</summary>
[ChangesSyncArea(SyncArea.Habits | SyncArea.Plan | SyncArea.Cardio | SyncArea.Mobility)]
public sealed record UndoSessionCompletionCommand(Guid PlanId, Guid CompletionId) : ICommand<Result<bool>>;

public sealed class UndoSessionCompletionCommandHandler : IRequestHandler<UndoSessionCompletionCommand, Result<bool>>
{
    private readonly ITrainingPlanRepository _plans;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly SessionHabitTicker _habitTicker;
    private readonly ILocalClock _clock;

    public UndoSessionCompletionCommandHandler(ITrainingPlanRepository plans, IUnitOfWork unitOfWork, ICurrentUserService currentUser,
        SessionHabitTicker habitTicker, ILocalClock clock)
    {
        _habitTicker = habitTicker;
        _clock = clock;
        _plans = plans;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
    }

    public async Task<Result<bool>> Handle(UndoSessionCompletionCommand request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<bool>(user);
        }

        var load = await PlanAccess.LoadOwnedAsync(_plans, user.Value, request.PlanId, cancellationToken);
        if (load.IsFailure)
        {
            return PlanAccess.Fail<bool>(load);
        }

        var id = new SessionCompletionId(request.CompletionId);
        var completion = load.Value.Completions.FirstOrDefault(c => c.Id == id);
        if (completion is null || !load.Value.UndoCompletion(id))
        {
            return Result.Failure<bool>("Completion not found.", ErrorCode.NotFound);
        }

        await _habitTicker.UntickAsync(load.Value, completion.Kind, completion.Date, _clock.NowUtc(), cancellationToken);

        _plans.Update(load.Value);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(true);
    }
}
