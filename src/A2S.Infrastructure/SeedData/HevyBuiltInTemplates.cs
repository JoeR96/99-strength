using System.Text.Json;

namespace A2S.Infrastructure.SeedData;

/// <summary>
/// Hevy's own exercise template ids by title, from the embedded hevy-exercises.json. Custom templates in that
/// file belong to one Hevy account, so they are left out.
/// </summary>
public static class HevyBuiltInTemplates
{
    private static readonly Lazy<IReadOnlyDictionary<string, string>> ByTitle = new(Load);

    public static string? IdFor(string title) => ByTitle.Value.GetValueOrDefault(title);

    private static IReadOnlyDictionary<string, string> Load()
    {
        using var stream = typeof(HevyBuiltInTemplates).Assembly.GetManifestResourceStream(MuscleGroupBackfill.ResourceName)
            ?? throw new InvalidOperationException("Embedded resource 'hevy-exercises.json' not found.");
        var rows = JsonSerializer.Deserialize<List<Row>>(stream, Options)
            ?? throw new InvalidOperationException("Failed to deserialize hevy-exercises.json.");

        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in rows.Where(r => !r.IsCustom))
        {
            map.TryAdd(row.Title, row.Id);
        }

        return map;
    }

    private static readonly JsonSerializerOptions Options = new() { PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower };

    private sealed record Row(string Id, string Title, bool IsCustom);
}
