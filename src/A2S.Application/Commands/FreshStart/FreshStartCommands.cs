using A2S.Application.Common;
using A2S.Application.Interfaces;
using A2S.Application.Sync;
using A2S.Domain.Aggregates.Sync;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Commands.FreshStart;

/// <summary>Stops the active plan and its program without starting another. Both are kept, with their history.</summary>
[ChangesSyncArea(SyncArea.Plan | SyncArea.Workout)]
public sealed record EndPlanCommand : ICommand<Result<bool>>;

public sealed class EndPlanCommandHandler : IRequestHandler<EndPlanCommand, Result<bool>>
{
    private readonly ITrainingPlanRepository _plans;
    private readonly IWorkoutRepository _workouts;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;

    public EndPlanCommandHandler(ITrainingPlanRepository plans, IWorkoutRepository workouts, IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    {
        _plans = plans;
        _workouts = workouts;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
    }

    public async Task<Result<bool>> Handle(EndPlanCommand request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<bool>(user);
        }

        if (await _plans.GetActiveForUserAsync(user.Value, cancellationToken) is { } plan)
        {
            plan.Deactivate();
            _plans.Update(plan);
        }

        if (await _workouts.GetActiveWorkoutAsync(user.Value, cancellationToken) is { } workout)
        {
            workout.Deactivate();
            _workouts.Update(workout);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(true);
    }
}

/// <summary>Wipes all training data into a backup (<see cref="ITrainingDataVault"/>). The value is null when there was nothing to wipe.</summary>
[ChangesSyncArea(SyncArea.All)]
public sealed record WipeTrainingDataCommand : ICommand<Result<TrainingBackupDto?>>;

public sealed class WipeTrainingDataCommandHandler : IRequestHandler<WipeTrainingDataCommand, Result<TrainingBackupDto?>>
{
    private readonly ITrainingDataVault _vault;
    private readonly ICurrentUserService _currentUser;

    public WipeTrainingDataCommandHandler(ITrainingDataVault vault, ICurrentUserService currentUser)
    {
        _vault = vault;
        _currentUser = currentUser;
    }

    public async Task<Result<TrainingBackupDto?>> Handle(WipeTrainingDataCommand request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        return user.IsFailure
            ? PlanAccess.Fail<TrainingBackupDto?>(user)
            : Result.Success(await _vault.WipeAsync(user.Value, cancellationToken));
    }
}

[ChangesSyncArea(SyncArea.All)]
public sealed record RestoreTrainingDataCommand(Guid BackupId) : ICommand<Result<bool>>;

public sealed class RestoreTrainingDataCommandHandler : IRequestHandler<RestoreTrainingDataCommand, Result<bool>>
{
    private readonly ITrainingDataVault _vault;
    private readonly ICurrentUserService _currentUser;

    public RestoreTrainingDataCommandHandler(ITrainingDataVault vault, ICurrentUserService currentUser)
    {
        _vault = vault;
        _currentUser = currentUser;
    }

    public async Task<Result<bool>> Handle(RestoreTrainingDataCommand request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<bool>(user);
        }

        return await _vault.RestoreAsync(user.Value, request.BackupId, cancellationToken)
            ? Result.Success(true)
            : Result.Failure<bool>("That backup was not found.", ErrorCode.NotFound);
    }
}
