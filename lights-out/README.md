# Lights Out

A small Windows taskbar app that switches **every RGB light in your PC off with one click**, and puts them all back exactly as they were with another click.

- **Left-click** the bulb in the taskbar tray: lights off. Click again: lights back on.
- **Right-click** for the menu: Turn lights ON/OFF, Keep lights off after restart or sleep, Start with Windows, Open settings folder, Exit.
- It **starts with Windows** automatically (you can turn this off in the menu).
- If your lights were off when you shut down or the PC went to sleep, they're switched off again when it comes back. Your hardware usually turns its default lighting back on at boot.

## How it reaches your lights

Every RGB brand has its own software (Armoury Crate, iCUE, Mystic Light, RGB Fusion, Synapse, G Hub…), and none of them let other apps turn everything off. Lights Out goes through **[OpenRGB](https://openrgb.org)**, the free open-source tool that supports hundreds of devices from most brands: motherboards, RAM, graphics cards, fans and AIO coolers, LED strips, keyboards, mice, headsets and more. The [OpenRGB supported devices list](https://openrgb.org/devices.html) shows what it covers.

When you click the bulb, Lights Out:

1. Connects to OpenRGB. If OpenRGB isn't running, Lights Out starts it in the background with its SDK server on.
2. Saves what every device is showing: mode, speed, direction, colours, per-LED colours.
3. Switches each device off, using the first of these that the device supports:
   - its own hardware **Off** mode
   - **Direct** (software-controlled) mode with every LED set to black
   - **Static** mode set to black
4. On the next click, it puts every device back exactly as it was saved.

## Setup

1. **Install OpenRGB** from [openrgb.org](https://openrgb.org/releases.html). Lights Out finds it in `Program Files\OpenRGB`, `%LOCALAPPDATA%\Programs\OpenRGB`, or in an `OpenRGB` folder next to `LightsOut.exe`. If it's somewhere else, set its path in `settings.json` (see below).
2. **Run OpenRGB once by itself** and check it can see and change your lights. On many PCs, motherboard and RAM lighting only shows up when OpenRGB runs **as administrator**. If that's true for yours, right-click `OpenRGB.exe` > Properties > Compatibility > tick *Run this program as an administrator*. Windows then shows a UAC prompt when Lights Out starts OpenRGB.
3. **Close your brand's RGB software**, or stop it from starting with Windows. Armoury Crate, iCUE and the others fight OpenRGB for control of the lights and will turn them back on.
4. **Run `LightsOut.exe`.** A light-bulb icon appears in the taskbar tray. If it's hidden behind the `^` arrow, drag it onto the taskbar to keep it in view.

## Settings

Right-click the bulb > **Open settings folder** to open `%APPDATA%\LightsOut`. Edit `settings.json` there; changes take effect on the next click.

| Setting | Default | What it does |
|---|---|---|
| `OpenRgbHost` | `127.0.0.1` | Where the OpenRGB SDK server runs. |
| `OpenRgbPort` | `6742` | OpenRGB's SDK server port. |
| `OpenRgbPath` | *(empty)* | Full path to `OpenRGB.exe`, if it isn't in one of the usual places. |
| `AutoLaunchOpenRgb` | `true` | Start OpenRGB in the background when it isn't running. |
| `RestoreProfile` | *(empty)* | Name of an OpenRGB profile to load when turning lights back **on**, instead of restoring what was showing before. |
| `KeepOffAfterRestartOrSleep` | `true` | Switch the lights off again after a restart or waking from sleep if you'd left them off. |

`lightsout.log` in the same folder records what happened on each click. Check it if a device doesn't switch off.

## Build it yourself

You need the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0).

```powershell
cd lights-out\src\LightsOut
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o publish
```

`publish\LightsOut.exe` is a single file that runs without .NET installed. For a much smaller exe that needs the [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0) installed, use `--self-contained false` instead.

The **Lights Out** GitHub Actions workflow builds and tests this on Windows for every change and uploads `LightsOut.exe` as a build artifact.

## Tests

`tests/fake_openrgb_server.py` is a small fake OpenRGB SDK server with made-up devices: a motherboard with an Off mode, a keyboard without one, Static-only RAM, and a per-LED strip. The test program runs the real switching code against it and checks every device turns off and is restored exactly:

```bash
cd lights-out/tests/LightsOut.Tests
dotnet run -c Release
```

## Limits

- **Only devices OpenRGB supports.** A device missing from OpenRGB's device list can't be switched off by Lights Out either.
- **Lights not controlled over USB or SMBus**, such as fans on a plain 3-pin ARGB hub with no controller, or a case's own LED button, can't be reached by any software.
- **Windows Dynamic Lighting** (Windows 11) only lets the app in the foreground control lights, so a tray app can't use it. Devices that work with Dynamic Lighting usually work with OpenRGB too.
- **Monitor and laptop keyboard backlights** aren't RGB lighting, so Lights Out leaves them alone.
