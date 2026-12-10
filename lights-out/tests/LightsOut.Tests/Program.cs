using System.Diagnostics;
using LightsOut;
using OpenRGB.NET;

// Usage: dotnet run -c Release   (starts the fake server itself; needs Python 3 on PATH)
const int Port = 6799;
string serverScript = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../fake_openrgb_server.py"));

// Keep the test's settings/state away from a real install.
string home = Directory.CreateTempSubdirectory("lightsout-test").FullName;
Environment.SetEnvironmentVariable("APPDATA", home);
Environment.SetEnvironmentVariable("XDG_CONFIG_HOME", home);

using var server = Process.Start(new ProcessStartInfo(OperatingSystem.IsWindows() ? "python" : "python3", $"\"{serverScript}\" {Port}") { RedirectStandardOutput = true })!;
server.StandardOutput.ReadLine(); // wait for "listening"

int failures = 0;
void Check(bool condition, string what)
{
    Console.WriteLine($"{(condition ? "PASS" : "FAIL")}  {what}");
    if (!condition) failures++;
}

try
{
    var settings = new Settings { OpenRgbPort = Port, AutoLaunchOpenRgb = false };
    var controller = new LightController(settings);

    Device[] Read()
    {
        using var client = new OpenRgbClient("127.0.0.1", Port, "test", true, 1500);
        return client.GetAllControllerData();
    }
    bool AllBlack(Color[] colors) => colors.All(c => c.R == 0 && c.G == 0 && c.B == 0);
    Mode Active(Device d) => d.Modes[d.ActiveModeIndex];

    Device[] before = Read();

    // ---- Lights off ----
    var off = controller.TurnOff();
    Device[] dark = Read();
    Check(off.Succeeded == 4 && off.Failed == 0, $"all 4 devices switched off ({off})");
    Check(Active(dark[0]).Name == "Off", "motherboard uses its hardware Off mode");
    Check(Active(dark[1]).Name == "Direct" && AllBlack(dark[1].Colors), "keyboard (no Off mode) is Direct + all LEDs black");
    Check(Active(dark[2]).Name == "Static" && AllBlack(Active(dark[2]).Colors), "RAM (Static only) is set to black");
    Check(Active(dark[3]).Name == "Off", "LED strip uses its Off mode");
    Check(AppStorage.LoadState().LightsOff, "state file records lights as off");

    // Pressing off again must not overwrite the saved colours with black.
    controller.TurnOff();
    Check(AppStorage.LoadState().Snapshot[2].ModeColors[0] == 0x0000FF, "second 'off' keeps the original snapshot");

    // ---- Lights on ----
    var on = controller.TurnOn();
    Device[] lit = Read();
    Check(on.Succeeded == 4 && on.Failed == 0, $"all 4 devices restored ({on})");
    for (int i = 0; i < before.Length; i++)
    {
        Mode was = Active(before[i]), now = Active(lit[i]);
        Check(was.Name == now.Name, $"{before[i].Name}: mode back to '{was.Name}' (got '{now.Name}')");
        Check(was.Speed == now.Speed && was.Direction == now.Direction, $"{before[i].Name}: speed/direction restored");
        Check(was.Colors.SequenceEqual(now.Colors), $"{before[i].Name}: mode colours restored");
    }
    Check(before[3].Colors.SequenceEqual(lit[3].Colors), "LED strip: per-LED colours restored");
    Check(!AppStorage.LoadState().LightsOff, "state file records lights as on");

    // ---- Profile restore ----
    controller.TurnOff();
    var profileController = new LightController(new Settings { OpenRgbPort = Port, AutoLaunchOpenRgb = false, RestoreProfile = "evening" });
    profileController.TurnOn();
    Check(Read().All(d => d.ActiveModeIndex == 0), "RestoreProfile loads the named OpenRGB profile");

    // ---- No server ----
    try
    {
        new LightController(new Settings { OpenRgbPort = 1, AutoLaunchOpenRgb = false }).TurnOff();
        Check(false, "unreachable server raises a friendly error");
    }
    catch (LightsException ex)
    {
        Check(ex.Message.Contains("SDK server"), $"unreachable server raises a friendly error: \"{ex.Message}\"");
    }
}
finally
{
    server.Kill();
}

Console.WriteLine(failures == 0 ? "\nAll checks passed." : $"\n{failures} check(s) failed.");
return failures == 0 ? 0 : 1;
