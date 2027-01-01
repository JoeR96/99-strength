using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Common;

namespace A2S.Domain.Repositories;

/// <summary>Mobility checks, at most one per user per local date.</summary>
public interface IMobilityCheckRepository : IRepository<MobilityCheck, MobilityCheckId>
{
    Task<MobilityCheck?> GetForDateAsync(UserId userId, DateOnly date, CancellationToken ct = default);

    /// <summary>Every check, oldest first.</summary>
    Task<IReadOnlyList<MobilityCheck>> ListForUserAsync(UserId userId, CancellationToken ct = default);
}
