using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace A2S.Infrastructure.Persistence;

/// <summary>
/// Persistence model (not a domain concept): one user's training data as it was before a wipe or a restore,
/// written and read by <see cref="Services.TrainingDataVault"/>. Never deleted by the app.
/// </summary>
public sealed class TrainingBackup
{
    public Guid Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; set; }

    /// <summary>Table name → rows, as Postgres' own <c>to_jsonb</c> wrote them.</summary>
    public string Data { get; set; } = "{}";
}

public sealed class TrainingBackupConfiguration : IEntityTypeConfiguration<TrainingBackup>
{
    public void Configure(EntityTypeBuilder<TrainingBackup> builder)
    {
        builder.ToTable("TrainingBackups");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Id).ValueGeneratedNever();
        builder.Property(b => b.UserId).HasMaxLength(256).IsRequired();
        builder.Property(b => b.Data).HasColumnType("jsonb").IsRequired();
        builder.HasIndex(b => new { b.UserId, b.CreatedAtUtc });
    }
}
