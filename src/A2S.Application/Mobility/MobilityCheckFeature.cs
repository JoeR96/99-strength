using A2S.Application.Common;
using A2S.Application.Sync;
using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Aggregates.Sync;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using MediatR;

namespace A2S.Application.Mobility;

/// <summary>A left and right result; either may be missing.</summary>
public sealed record SidePairDto(decimal? Left, decimal? Right)
{
    public static SidePairDto From(SidePair pair) => new(pair.Left, pair.Right);
    public SidePair ToDomain() => new(Left, Right);
}

/// <summary>The five measurements; null where a test was skipped.</summary>
public sealed record MobilityMeasurementsDto(
    decimal? EarToWallCm,
    SidePairDto? HipFlexorDropCm,
    SidePairDto? OneLegBridgeSeconds,
    SidePairDto? KneeToWallCm,
    decimal? DeepSquatSeconds);

public sealed record MobilityCheckDto(DateOnly Date, MobilityMeasurementsDto Results)
{
    public static MobilityCheckDto From(MobilityCheck c) => new(c.Date, new MobilityMeasurementsDto(
        c.EarToWallCm, SidePairDto.From(c.HipFlexorDropCm), SidePairDto.From(c.OneLegBridgeSeconds), SidePairDto.From(c.KneeToWallCm), c.DeepSquatSeconds));
}

/// <summary>Every mobility check the person has done, oldest first.</summary>
public sealed record ListMobilityChecksQuery : IQuery<Result<IReadOnlyList<MobilityCheckDto>>>;

public sealed class ListMobilityChecksQueryHandler : IRequestHandler<ListMobilityChecksQuery, Result<IReadOnlyList<MobilityCheckDto>>>
{
    private readonly IMobilityCheckRepository _checks;
    private readonly ICurrentUserService _currentUser;

    public ListMobilityChecksQueryHandler(IMobilityCheckRepository checks, ICurrentUserService currentUser)
    {
        _checks = checks;
        _currentUser = currentUser;
    }

    public async Task<Result<IReadOnlyList<MobilityCheckDto>>> Handle(ListMobilityChecksQuery request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<IReadOnlyList<MobilityCheckDto>>(user);
        }

        var checks = await _checks.ListForUserAsync(user.Value, cancellationToken);
        return Result.Success<IReadOnlyList<MobilityCheckDto>>(checks.Select(MobilityCheckDto.From).ToList());
    }
}

/// <summary>Saves the check for a local date; saving the same day again replaces it.</summary>
[ChangesSyncArea(SyncArea.Plan)]
public sealed record SaveMobilityCheckCommand(DateOnly Date, MobilityMeasurementsDto Results) : ICommand<Result<MobilityCheckDto>>;

public sealed class SaveMobilityCheckCommandHandler : IRequestHandler<SaveMobilityCheckCommand, Result<MobilityCheckDto>>
{
    private readonly IMobilityCheckRepository _checks;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;

    public SaveMobilityCheckCommandHandler(IMobilityCheckRepository checks, IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    {
        _checks = checks;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
    }

    public async Task<Result<MobilityCheckDto>> Handle(SaveMobilityCheckCommand request, CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        if (user.IsFailure)
        {
            return PlanAccess.Fail<MobilityCheckDto>(user);
        }

        try
        {
            var existing = await _checks.GetForDateAsync(user.Value, request.Date, cancellationToken);
            var check = existing ?? MobilityCheck.Create(user.Value, request.Date);
            var r = request.Results;
            check.Record(r.EarToWallCm, Pair(r.HipFlexorDropCm), Pair(r.OneLegBridgeSeconds), Pair(r.KneeToWallCm), r.DeepSquatSeconds);
            if (existing is null)
            {
                await _checks.AddAsync(check, cancellationToken);
            }
            else
            {
                _checks.Update(check);
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            return Result.Success(MobilityCheckDto.From(check));
        }
        catch (DomainException ex)
        {
            return PlanAccess.FromDomain<MobilityCheckDto>(ex);
        }
    }

    private static SidePair Pair(SidePairDto? pair) => pair?.ToDomain() ?? default;
}
