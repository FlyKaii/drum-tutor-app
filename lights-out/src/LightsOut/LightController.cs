using OpenRGB.NET;
using RgbColor = OpenRGB.NET.Color;

namespace LightsOut;

internal sealed record LightsResult(int Succeeded, int Failed, string? Note = null);

/// <summary>Switches every RGB device OpenRGB knows about off, and back to how it was.</summary>
internal sealed class LightController(Settings settings)
{
    private static readonly RgbColor Black = new(0, 0, 0);

    public LightsResult TurnOff(Action<string>? progress = null)
    {
        using var client = OpenRgbConnection.Connect(settings, progress);
        Device[] devices = client.GetAllControllerData();
        if (devices.Length == 0)
        {
            throw new LightsException("OpenRGB did not find any RGB devices to turn off.");
        }

        var state = AppStorage.LoadState();

        // Only take a snapshot while the lights are on, so pressing "off" twice
        // never overwrites the real colours with black.
        if (!state.LightsOff || state.Snapshot.Count == 0)
        {
            state.Snapshot = devices.Select(Snapshot).ToList();
        }

        int ok = 0, failed = 0;
        foreach (var device in devices)
        {
            try
            {
                SwitchOff(client, device);
                ok++;
            }
            catch (Exception ex)
            {
                failed++;
                AppStorage.Log($"Could not switch off '{device.Name}': {ex.Message}");
            }
        }

        state.LightsOff = true;
        AppStorage.SaveState(state);
        AppStorage.Log($"Lights off: {ok} device(s) switched off, {failed} failed.");
        return new LightsResult(ok, failed);
    }

    public LightsResult TurnOn(Action<string>? progress = null)
    {
        using var client = OpenRgbConnection.Connect(settings, progress);
        var state = AppStorage.LoadState();

        if (!string.IsNullOrWhiteSpace(settings.RestoreProfile))
        {
            string profile = settings.RestoreProfile.Trim();
            if (!client.GetProfiles().Contains(profile, StringComparer.OrdinalIgnoreCase))
            {
                throw new LightsException($"OpenRGB has no profile called \"{profile}\".");
            }
            client.LoadProfile(profile);
            state.LightsOff = false;
            AppStorage.SaveState(state);
            AppStorage.Log($"Lights on: loaded OpenRGB profile '{profile}'.");
            return new LightsResult(client.GetControllerCount(), 0);
        }

        Device[] devices = client.GetAllControllerData();
        var saved = state.Snapshot.ToLookup(s => s.Key);

        int ok = 0, failed = 0;
        foreach (var device in devices)
        {
            DeviceSnapshot? snapshot = MatchSnapshot(device, saved);
            if (snapshot is null)
            {
                continue; // A device we never switched off.
            }

            try
            {
                Restore(client, device, snapshot);
                ok++;
            }
            catch (Exception ex)
            {
                failed++;
                AppStorage.Log($"Could not restore '{device.Name}': {ex.Message}");
            }
        }

        state.LightsOff = false;
        AppStorage.SaveState(state);
        AppStorage.Log($"Lights on: {ok} device(s) restored, {failed} failed.");

        string? note = state.Snapshot.Count == 0
            ? "There was no saved lighting to restore. Set your colours in OpenRGB, or choose a profile in settings.json."
            : null;
        return new LightsResult(ok, failed, note);
    }

    private static void SwitchOff(OpenRgbClient client, Device device)
    {
        Mode[] modes = device.Modes;

        // 1. A real hardware "Off" mode is the cleanest way to switch a device off.
        Mode? off = modes.FirstOrDefault(m => NameIs(m, "Off"));
        if (off is not null)
        {
            client.UpdateMode(device.Index, off.Index, null, null, null);
            return;
        }

        // 2. Software control: Direct (or any per-LED mode) with every LED black.
        Mode? perLed = modes.FirstOrDefault(m => NameIs(m, "Direct"))
                       ?? modes.FirstOrDefault(m => NameIs(m, "Custom"))
                       ?? modes.FirstOrDefault(m => m.Flags.HasFlag(ModeFlags.HasPerLedColor));
        if (perLed is not null)
        {
            client.UpdateMode(device.Index, perLed.Index, null, null, null);
            SetAllLeds(client, device, Black);
            return;
        }

        // 3. A static mode with its own colour, set to black.
        Mode? staticMode = modes.FirstOrDefault(m => NameIs(m, "Static") &&
                                                     m.Flags.HasFlag(ModeFlags.HasModeSpecificColor) &&
                                                     m.Colors.Length > 0);
        if (staticMode is not null)
        {
            client.UpdateMode(device.Index, staticMode.Index, null, null,
                Enumerable.Repeat(Black, staticMode.Colors.Length).ToArray());
            return;
        }

        // 4. Last resort: let OpenRGB pick its custom mode, then paint everything black.
        client.SetCustomMode(device.Index);
        SetAllLeds(client, device, Black);
    }

    private static void Restore(OpenRgbClient client, Device device, DeviceSnapshot snapshot)
    {
        if (snapshot.ModeIndex < 0 || snapshot.ModeIndex >= device.Modes.Length)
        {
            throw new InvalidOperationException("its saved mode no longer exists");
        }

        Mode mode = device.Modes[snapshot.ModeIndex];
        // OpenRGB only accepts mode colours when the count matches the mode exactly.
        RgbColor[]? modeColors = snapshot.ModeColors.Count > 0 && snapshot.ModeColors.Count == mode.Colors.Length
            ? snapshot.ModeColors.Select(Unpack).ToArray()
            : null;

        client.UpdateMode(
            device.Index,
            mode.Index,
            mode.SupportsSpeed ? snapshot.Speed : null,
            mode.SupportsDirection && snapshot.Direction is int dir ? (Direction)dir : null,
            modeColors);

        if (mode.Flags.HasFlag(ModeFlags.HasPerLedColor) && device.Leds.Length > 0 &&
            snapshot.LedColors.Count == device.Leds.Length)
        {
            client.UpdateLeds(device.Index, snapshot.LedColors.Select(Unpack).ToArray());
        }
    }

    private static void SetAllLeds(OpenRgbClient client, Device device, RgbColor color)
    {
        if (device.Leds.Length > 0)
        {
            client.UpdateLeds(device.Index, Enumerable.Repeat(color, device.Leds.Length).ToArray());
        }
    }

    private static DeviceSnapshot Snapshot(Device device)
    {
        Mode? active = device.ActiveModeIndex >= 0 && device.ActiveModeIndex < device.Modes.Length
            ? device.Modes[device.ActiveModeIndex]
            : null;

        return new DeviceSnapshot
        {
            Name = device.Name,
            Location = device.Location,
            Serial = device.Serial,
            Index = device.Index,
            ModeIndex = device.ActiveModeIndex,
            Speed = active?.SupportsSpeed == true ? active.Speed : null,
            Direction = active?.SupportsDirection == true ? (int)active.Direction : null,
            ModeColors = active?.Colors.Select(Pack).ToList() ?? new(),
            LedColors = device.Colors.Select(Pack).ToList(),
        };
    }

    private static DeviceSnapshot? MatchSnapshot(Device device, ILookup<string, DeviceSnapshot> byKey)
    {
        string key = $"{device.Name}|{device.Location}|{device.Serial}";
        var matches = byKey[key].ToList();
        return matches.Count switch
        {
            0 => null,
            1 => matches[0],
            // Identical devices (e.g. two RAM sticks): fall back to their position in the list.
            _ => matches.FirstOrDefault(s => s.Index == device.Index) ?? matches[0],
        };
    }

    private static bool NameIs(Mode mode, string name) =>
        string.Equals(mode.Name?.Trim(), name, StringComparison.OrdinalIgnoreCase);

    private static int Pack(RgbColor c) => (c.R << 16) | (c.G << 8) | c.B;
    private static RgbColor Unpack(int v) => new((byte)(v >> 16), (byte)(v >> 8), (byte)v);
}
