using System.Diagnostics;
using OpenRGB.NET;

namespace LightsOut;

/// <summary>
/// Connects to the OpenRGB SDK server, starting OpenRGB in the background first if needed.
/// </summary>
internal static class OpenRgbConnection
{
    private const string ClientName = "Lights Out";
    private static readonly TimeSpan StartupWait = TimeSpan.FromSeconds(45);

    public static OpenRgbClient Connect(Settings settings, Action<string>? progress = null)
    {
        if (TryConnect(settings, out var client))
        {
            return client!;
        }

        if (!settings.AutoLaunchOpenRgb)
        {
            throw new LightsException(
                "Could not reach OpenRGB. Open OpenRGB and turn on its SDK server (SDK Server tab > Start Server).");
        }

        string? exe = FindOpenRgb(settings);
        if (exe is null)
        {
            throw new LightsException(
                "OpenRGB was not found. Install it from openrgb.org, or set \"OpenRgbPath\" in settings.json.");
        }

        if (!Process.GetProcessesByName("OpenRGB").Any())
        {
            progress?.Invoke("Starting OpenRGB…");
            AppStorage.Log($"Starting {exe}");
            try
            {
                // Shell execute so Windows can show the UAC prompt if OpenRGB is set to run as administrator
                // (it needs admin rights to reach motherboard and RAM lighting on many PCs).
                Process.Start(new ProcessStartInfo(exe, $"--server --server-port {settings.OpenRgbPort} --startminimized")
                {
                    UseShellExecute = true,
                    WorkingDirectory = Path.GetDirectoryName(exe)!,
                });
            }
            catch (System.ComponentModel.Win32Exception ex)
            {
                throw new LightsException($"Could not start OpenRGB: {ex.Message}");
            }
        }

        var timer = Stopwatch.StartNew();
        while (timer.Elapsed < StartupWait)
        {
            Thread.Sleep(1000);
            if (TryConnect(settings, out client))
            {
                WaitForDevices(client!, timer);
                return client!;
            }
        }

        throw new LightsException(
            "OpenRGB is running but its SDK server is not answering. In OpenRGB open the SDK Server tab and click Start Server.");
    }

    /// <summary>OpenRGB finds devices in the background after it starts; wait until the list settles.</summary>
    private static void WaitForDevices(OpenRgbClient client, Stopwatch timer)
    {
        int last = -1;
        int stableFor = 0;
        while (timer.Elapsed < StartupWait && stableFor < 3)
        {
            int count = client.GetControllerCount();
            stableFor = count > 0 && count == last ? stableFor + 1 : 0;
            last = count;
            Thread.Sleep(1000);
        }
    }

    private static bool TryConnect(Settings settings, out OpenRgbClient? client)
    {
        try
        {
            client = new OpenRgbClient(settings.OpenRgbHost, settings.OpenRgbPort, ClientName, true, 1500);
            return true;
        }
        catch (Exception ex)
        {
            AppStorage.Log($"OpenRGB not reachable at {settings.OpenRgbHost}:{settings.OpenRgbPort}: {ex.GetType().Name}: {ex.Message}");
            client = null;
            return false;
        }
    }

    public static string? FindOpenRgb(Settings settings)
    {
        var candidates = new List<string>();
        if (!string.IsNullOrWhiteSpace(settings.OpenRgbPath))
        {
            candidates.Add(Environment.ExpandEnvironmentVariables(settings.OpenRgbPath));
        }

        string appDir = AppContext.BaseDirectory;
        string programFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string programFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

        candidates.AddRange(new[]
        {
            Path.Combine(appDir, "OpenRGB", "OpenRGB.exe"),
            Path.Combine(appDir, "OpenRGB.exe"),
            Path.Combine(programFiles, "OpenRGB", "OpenRGB.exe"),
            Path.Combine(programFilesX86, "OpenRGB", "OpenRGB.exe"),
            Path.Combine(localAppData, "Programs", "OpenRGB", "OpenRGB.exe"),
            Path.Combine(localAppData, "OpenRGB", "OpenRGB.exe"),
        });

        return candidates.FirstOrDefault(File.Exists);
    }
}

/// <summary>An error with a message that is fit to show the user.</summary>
internal sealed class LightsException(string message) : Exception(message);
