using System.Text.Json;
using System.Text.Json.Nodes;
using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace A2S.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core configuration for the CardioTrack aggregate root. Stages, state, sessions, audit,
/// benchmarks and the undo snapshot are jsonb values (see <see cref="JsonColumn"/>): the aggregate
/// replaces them wholesale, and none of them is queried by SQL.
/// </summary>
public class CardioTrackConfiguration : IEntityTypeConfiguration<CardioTrack>
{
    public void Configure(EntityTypeBuilder<CardioTrack> builder)
    {
        builder.ToTable("CardioTracks");

        builder.HasKey(t => t.Id);

        builder.Property(t => t.Id)
            .HasConversion(id => id.Value, value => new CardioTrackId(value))
            .ValueGeneratedNever();

        builder.Property<uint>("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.Property(t => t.UserId)
            .HasConversion(id => id.Value, value => new UserId(value))
            .HasMaxLength(256)
            .IsRequired();

        builder.Property(t => t.Name).IsRequired().HasMaxLength(200);
        builder.Property(t => t.Modality).HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(t => t.Status).HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(t => t.TemplateKey).HasMaxLength(50);
        builder.Property(t => t.Notes).HasMaxLength(1000);
        builder.Property(t => t.StartedOn).IsRequired();

        builder.Property(t => t.State)
            .HasColumnType("jsonb")
            .HasConversion(JsonColumn.ValueConverter<CardioTrackState>(), JsonColumn.ValueComparer<CardioTrackState>())
            .IsRequired();

        builder.Property(t => t.Benchmark)
            .HasColumnType("jsonb")
            .HasConversion(JsonColumn.ValueConverter<TrackBenchmark?>(), JsonColumn.ValueComparer<TrackBenchmark?>());

        builder.Property(t => t.LastSnapshot)
            .HasColumnType("jsonb")
            .HasConversion(new ValueConverter<CardioTrackSnapshot?, string>(
                    snapshot => JsonSerializer.Serialize(snapshot, JsonColumn.Options),
                    json => JsonSerializer.Deserialize<CardioTrackSnapshot?>(WithoutWeightConditions(json), JsonColumn.Options)),
                JsonColumn.ValueComparer<CardioTrackSnapshot?>());

        MapList<TrackStage>(builder, "_stages", "Stages");
        MapList<CardioTrackSession>(builder, "_sessions", "Sessions");
        MapList<CardioTrackAuditEntry>(builder, "_audit", "Audit");
        MapList<BenchmarkResult>(builder, "_benchmarks", "Benchmarks");
        builder.Property<List<GateCondition>>("_startGate")
            .HasColumnName("StartGate")
            .HasColumnType("jsonb")
            .HasConversion(new ValueConverter<List<GateCondition>, string>(
                    gate => JsonSerializer.Serialize(gate, JsonColumn.Options),
                    json => JsonSerializer.Deserialize<List<GateCondition>>(WithoutWeightConditions(json), JsonColumn.Options)!),
                JsonColumn.ValueComparer<List<GateCondition>>())
            .HasDefaultValueSql("'[]'::jsonb")
            .IsRequired()
            .UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.Ignore(t => t.Stages);
        builder.Ignore(t => t.Sessions);
        builder.Ignore(t => t.Audit);
        builder.Ignore(t => t.Benchmarks);
        builder.Ignore(t => t.StartGate);
        builder.Ignore(t => t.CurrentStage);
        builder.Ignore(t => t.Strategy);
        builder.Ignore(t => t.Prescription);
        builder.Ignore(t => t.SessionsToStepUp);
        builder.Ignore(t => t.CanUndo);
        builder.Ignore(t => t.IsHard);
        builder.Ignore(t => t.DomainEvents);

        builder.HasIndex(t => t.UserId);
    }

    /// <summary>
    /// Gates saved before body weight left the app can hold a weight condition, in the gate or in the undo snapshot, and
    /// so can a restored backup. It is dropped on read; the other conditions still apply.
    /// </summary>
    public static string WithoutWeightConditions(string json)
    {
        const string retired = "TrendWeightAtOrBelow";
        if (!json.Contains(retired, StringComparison.Ordinal))
        {
            return json;
        }

        var root = JsonNode.Parse(json)!;
        var gate = root as JsonArray ?? root["StartGate"] as JsonArray;
        gate?.RemoveAll(condition => (string?)condition?["Type"] == retired);
        return root.ToJsonString();
    }

    private static void MapList<T>(EntityTypeBuilder<CardioTrack> builder, string field, string column)
    {
        builder.Property<List<T>>(field)
            .HasColumnName(column)
            .HasColumnType("jsonb")
            .HasConversion(JsonColumn.ValueConverter<List<T>>(), JsonColumn.ValueComparer<List<T>>())
            .HasDefaultValueSql("'[]'::jsonb")
            .IsRequired()
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
