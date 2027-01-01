using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using A2S.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace A2S.Infrastructure.Repositories;

/// <summary>Repository for mobility checks.</summary>
public class MobilityCheckRepository : Repository<MobilityCheck, MobilityCheckId>, IMobilityCheckRepository
{
    public MobilityCheckRepository(A2SDbContext dbContext) : base(dbContext)
    {
    }

    public async Task<MobilityCheck?> GetForDateAsync(UserId userId, DateOnly date, CancellationToken ct = default) =>
        await Context.MobilityChecks.FirstOrDefaultAsync(c => c.UserId == userId && c.Date == date, ct);

    public async Task<IReadOnlyList<MobilityCheck>> ListForUserAsync(UserId userId, CancellationToken ct = default) =>
        await Context.MobilityChecks.AsNoTracking().Where(c => c.UserId == userId).OrderBy(c => c.Date).ToListAsync(ct);
}
