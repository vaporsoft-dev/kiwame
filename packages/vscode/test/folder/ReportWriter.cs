using System.Text.Json;

namespace Probes.Tools;

// NOTE: the server reads these reports every hour
/// <summary>Turns one snapshot into a report.</summary>
public sealed class ReportWriter(string folder)
{
    // TODO: read the folder from the settings
    private readonly string _folder = folder;

    public async Task WriteAsync(Snapshot snapshot)
    {
        // FIX: a second report on the same day replaces the first
        var name = $"{snapshot.Day:yyyy-MM-dd}.json";
        var path = Path.Combine(_folder, name);
        await using var file = File.Create(path);
        await JsonSerializer.SerializeAsync(file, snapshot);
    }
}
