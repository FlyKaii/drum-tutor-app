using System.Text.Json;

namespace LightsOut;

/// <summary>User-editable settings, stored in %APPDATA%\LightsOut\settings.json.</summary>
internal sealed class Settings
{
    /// <summary>Host of the OpenRGB SDK server.</summary>
    public string OpenRgbHost { get; set; } = "127.0.0.1";

    /// <summary>Port of the OpenRGB SDK server (OpenRGB's default is 6742).</summary>
    public int OpenRgbPort { get; set; } = 6742;

    /// <summary>Full path to OpenRGB.exe. Leave empty to search the usual install folders.</summary>
    public string OpenRgbPath { get; set; } = "";

    /// <summary>Start OpenRGB in the background (with its SDK server on) when it is not already running.</summary>
    public bool AutoLaunchOpenRgb { get; set; } = true;

    /// <summary>
    /// Optional: the name of an OpenRGB profile to load when turning the lights back on.
    /// Leave empty to restore exactly what each device was showing before it was switched off.
    /// </summary>
    public string RestoreProfile { get; set; } = "";

    /// <summary>Switch the lights off again after a restart or wake from sleep if they were off.</summary>
    public bool KeepOffAfterRestartOrSleep { get; set; } = true;

    /// <summary>Set once the app has registered itself to start with Windows on first run.</summary>
    public bool StartupConfigured { get; set; }
}

/// <summary>What the lights looked like before they were turned off, so they can be put back.</summary>
internal sealed class LightsState
{
    public bool LightsOff { get; set; }
    public List<DeviceSnapshot> Snapshot { get; set; } = new();
}

internal sealed class DeviceSnapshot
{
    public string Name { get; set; } = "";
    public string Location { get; set; } = "";
    public string Serial { get; set; } = "";
    public int Index { get; set; }
    public int ModeIndex { get; set; }
    public uint? Speed { get; set; }
    public int? Direction { get; set; }
    /// <summary>Mode colours, packed as 0xRRGGBB.</summary>
    public List<int> ModeColors { get; set; } = new();
    /// <summary>Per-LED colours, packed as 0xRRGGBB.</summary>
    public List<int> LedColors { get; set; } = new();

    public string Key => $"{Name}|{Location}|{Serial}";
}

internal static class AppStorage
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

    public static string Folder { get; } =
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "LightsOut");

    private static string SettingsPath => Path.Combine(Folder, "settings.json");
    private static string StatePath => Path.Combine(Folder, "state.json");
    public static string LogPath => Path.Combine(Folder, "lightsout.log");

    public static Settings LoadSettings() => Load<Settings>(SettingsPath) ?? new Settings();
    public static void SaveSettings(Settings settings) => Save(SettingsPath, settings);

    public static LightsState LoadState() => Load<LightsState>(StatePath) ?? new LightsState();
    public static void SaveState(LightsState state) => Save(StatePath, state);

    public static void Log(string message)
    {
        try
        {
            Directory.CreateDirectory(Folder);
            var info = new FileInfo(LogPath);
            if (info.Exists && info.Length > 512 * 1024)
            {
                info.Delete();
            }
            File.AppendAllText(LogPath, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss}  {message}{Environment.NewLine}");
        }
        catch
        {
            // Logging must never take the app down.
        }
    }

    private static T? Load<T>(string path) where T : class
    {
        try
        {
            return File.Exists(path) ? JsonSerializer.Deserialize<T>(File.ReadAllText(path), JsonOptions) : null;
        }
        catch (Exception ex)
        {
            Log($"Could not read {path}: {ex.Message}");
            return null;
        }
    }

    private static void Save<T>(string path, T value)
    {
        Directory.CreateDirectory(Folder);
        string temp = path + ".tmp";
        File.WriteAllText(temp, JsonSerializer.Serialize(value, JsonOptions));
        File.Move(temp, path, overwrite: true);
    }
}
