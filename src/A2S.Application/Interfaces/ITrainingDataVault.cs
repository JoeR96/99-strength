using A2S.Domain.Common;

namespace A2S.Application.Interfaces;

/// <summary>A copy of someone's training data kept on the server before it was wiped or replaced.</summary>
/// <param name="Sessions">Finished lifting, cardio and mobility sessions in it, so the person can tell copies apart.</param>
public sealed record TrainingBackupDto(Guid Id, DateTimeOffset CreatedAtUtc, IReadOnlyList<string> Plans, int Sessions);

/// <summary>
/// Everything a person has logged or set up for training, moved as a whole: exported, wiped and put back.
/// Account settings, the Hevy key, habits themselves (not their logs), reminders and access tokens are not
/// part of it.
/// </summary>
public interface ITrainingDataVault
{
    /// <summary>All of it as one JSON document: table name → rows.</summary>
    Task<string> ExportAsync(UserId userId, CancellationToken ct);

    /// <summary>Moves it into a backup in one transaction. Null when there was nothing to wipe.</summary>
    Task<TrainingBackupDto?> WipeAsync(UserId userId, CancellationToken ct);

    /// <summary>Newest first.</summary>
    Task<IReadOnlyList<TrainingBackupDto>> ListBackupsAsync(UserId userId, CancellationToken ct);

    /// <summary>
    /// Puts a backup back, in one transaction. What was there is moved into a backup of its own first, so a
    /// restore can be taken back too. False when the user has no such backup.
    /// </summary>
    Task<bool> RestoreAsync(UserId userId, Guid backupId, CancellationToken ct);
}
