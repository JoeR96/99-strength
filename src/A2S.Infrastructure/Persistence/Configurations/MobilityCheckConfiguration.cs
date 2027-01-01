using A2S.Domain.Aggregates.Mobility;
using A2S.Domain.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace A2S.Infrastructure.Persistence.Configurations;

/// <summary>EF Core configuration for MobilityCheck: one row per user per local date.</summary>
public class MobilityCheckConfiguration : IEntityTypeConfiguration<MobilityCheck>
{
    public void Configure(EntityTypeBuilder<MobilityCheck> builder)
    {
        builder.ToTable("MobilityChecks");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasConversion(id => id.Value, value => new MobilityCheckId(value)).ValueGeneratedNever();
        builder.Property(c => c.UserId).HasConversion(id => id.Value, value => new UserId(value)).HasMaxLength(256).IsRequired();
        builder.Property(c => c.Date).IsRequired();

        builder.Property(c => c.EarToWallCm).HasPrecision(5, 1);
        builder.Property(c => c.HipFlexorDropLeftCm).HasPrecision(5, 1);
        builder.Property(c => c.HipFlexorDropRightCm).HasPrecision(5, 1);
        builder.Property(c => c.OneLegBridgeLeftSeconds).HasPrecision(5, 1);
        builder.Property(c => c.OneLegBridgeRightSeconds).HasPrecision(5, 1);
        builder.Property(c => c.KneeToWallLeftCm).HasPrecision(5, 1);
        builder.Property(c => c.KneeToWallRightCm).HasPrecision(5, 1);
        builder.Property(c => c.DeepSquatSeconds).HasPrecision(5, 1);

        builder.HasIndex(c => new { c.UserId, c.Date }).IsUnique();
        builder.Ignore(c => c.HipFlexorDropCm);
        builder.Ignore(c => c.OneLegBridgeSeconds);
        builder.Ignore(c => c.KneeToWallCm);
        builder.Ignore(c => c.DomainEvents);
    }
}
