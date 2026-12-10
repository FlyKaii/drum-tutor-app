using System.Diagnostics;
using Microsoft.Win32;

namespace LightsOut;

/// <summary>The taskbar (notification area) icon. Left-click toggles the lights; right-click shows the menu.</summary>
internal sealed class TrayApp : ApplicationContext
{
    private readonly NotifyIcon _tray;
    private readonly Icon _iconOn = LoadIcon("LightsOn.ico");
    private readonly Icon _iconOff = LoadIcon("LightsOff.ico");
    private readonly ToolStripMenuItem _toggleItem;
    private readonly ToolStripMenuItem _keepOffItem;
    private readonly ToolStripMenuItem _startupItem;
    private readonly SynchronizationContext _ui;
    private Settings _settings;
    private bool _lightsOff;
    private bool _busy;

    public TrayApp(bool launchedAtStartup)
    {
        _ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
        _settings = AppStorage.LoadSettings();
        _lightsOff = AppStorage.LoadState().LightsOff;

        // Start with Windows by default, the first time the app runs.
        if (!_settings.StartupConfigured)
        {
            TrySetStartup(true);
            _settings.StartupConfigured = true;
            AppStorage.SaveSettings(_settings);
        }

        _toggleItem = new ToolStripMenuItem("", null, (_, _) => Toggle()) { Font = new Font(SystemFonts.MenuFont!, FontStyle.Bold) };
        _keepOffItem = new ToolStripMenuItem("Keep lights off after restart or sleep", null, (_, _) => ToggleKeepOff());
        _startupItem = new ToolStripMenuItem("Start with Windows", null, (_, _) => ToggleStartup());

        var menu = new ContextMenuStrip();
        menu.Items.AddRange(new ToolStripItem[]
        {
            _toggleItem,
            new ToolStripSeparator(),
            _keepOffItem,
            _startupItem,
            new ToolStripMenuItem("Open settings folder", null, (_, _) => OpenSettingsFolder()),
            new ToolStripSeparator(),
            new ToolStripMenuItem("Exit", null, (_, _) => ExitThread()),
        });
        menu.Opening += (_, _) => RefreshMenu();

        _tray = new NotifyIcon { ContextMenuStrip = menu, Visible = true };
        _tray.MouseClick += (_, e) =>
        {
            if (e.Button == MouseButtons.Left)
            {
                Toggle();
            }
        };

        SystemEvents.PowerModeChanged += OnPowerModeChanged;
        RefreshUi();

        // After a restart the hardware usually comes back lit; put it back the way the user left it.
        if (launchedAtStartup && _lightsOff && _settings.KeepOffAfterRestartOrSleep)
        {
            Run(turnOff: true, quiet: true, delay: TimeSpan.FromSeconds(5));
        }
        else if (launchedAtStartup && _settings.AutoLaunchOpenRgb)
        {
            // Get OpenRGB running and finding devices now, so the first click is instant.
            var settings = _settings;
            Task.Run(() =>
            {
                try
                {
                    OpenRgbConnection.Connect(settings).Dispose();
                }
                catch (Exception ex)
                {
                    AppStorage.Log($"Warm-up connection to OpenRGB failed: {ex.Message}");
                }
            });
        }
    }

    private void Toggle() => Run(turnOff: !_lightsOff, quiet: false);

    private void Run(bool turnOff, bool quiet, TimeSpan delay = default)
    {
        if (_busy)
        {
            return;
        }

        _busy = true;
        _settings = AppStorage.LoadSettings(); // Pick up any hand edits to settings.json.
        SetTooltip(turnOff ? "Lights Out – switching off…" : "Lights Out – switching on…");
        _toggleItem.Enabled = false;

        var controller = new LightController(_settings);
        Task.Run(() =>
        {
            if (delay > TimeSpan.Zero)
            {
                Thread.Sleep(delay);
            }
            void Progress(string message) => _ui.Post(_ => SetTooltip($"Lights Out – {message}"), null);
            return turnOff ? controller.TurnOff(Progress) : controller.TurnOn(Progress);
        }).ContinueWith(task => _ui.Post(_ => Finished(task, turnOff, quiet), null));
    }

    private void Finished(Task<LightsResult> task, bool turnOff, bool quiet)
    {
        _busy = false;
        _toggleItem.Enabled = true;

        if (task.IsFaulted)
        {
            Exception error = task.Exception!.GetBaseException();
            AppStorage.Log($"{(turnOff ? "Off" : "On")} failed: {error}");
            string message = error is LightsException ? error.Message : $"Something went wrong: {error.Message}";
            _tray.ShowBalloonTip(8000, "Lights Out", message, ToolTipIcon.Warning);
        }
        else
        {
            LightsResult result = task.Result;
            _lightsOff = turnOff;

            if (result.Note is not null)
            {
                _tray.ShowBalloonTip(6000, "Lights Out", result.Note, ToolTipIcon.Info);
            }
            else if (result.Failed > 0)
            {
                _tray.ShowBalloonTip(6000, "Lights Out",
                    $"{result.Failed} device(s) did not respond. See lightsout.log in the settings folder.",
                    ToolTipIcon.Warning);
            }
            else if (!quiet && result.Succeeded == 0)
            {
                _tray.ShowBalloonTip(4000, "Lights Out", "No devices were changed.", ToolTipIcon.Info);
            }
        }

        RefreshUi();
    }

    private void OnPowerModeChanged(object? sender, PowerModeChangedEventArgs e)
    {
        if (e.Mode == PowerModes.Resume)
        {
            _ui.Post(_ =>
            {
                if (_lightsOff && AppStorage.LoadSettings().KeepOffAfterRestartOrSleep)
                {
                    Run(turnOff: true, quiet: true, delay: TimeSpan.FromSeconds(5));
                }
            }, null);
        }
    }

    private void ToggleKeepOff()
    {
        _settings = AppStorage.LoadSettings();
        _settings.KeepOffAfterRestartOrSleep = !_settings.KeepOffAfterRestartOrSleep;
        AppStorage.SaveSettings(_settings);
        RefreshMenu();
    }

    private void ToggleStartup()
    {
        TrySetStartup(!StartupManager.IsEnabled);
        RefreshMenu();
    }

    private void TrySetStartup(bool enabled)
    {
        try
        {
            StartupManager.SetEnabled(enabled);
        }
        catch (Exception ex)
        {
            AppStorage.Log($"Could not change the Windows startup setting: {ex.Message}");
            _tray?.ShowBalloonTip(5000, "Lights Out", "Could not change the Windows startup setting.", ToolTipIcon.Warning);
        }
    }

    private static void OpenSettingsFolder()
    {
        Directory.CreateDirectory(AppStorage.Folder);
        string settingsFile = Path.Combine(AppStorage.Folder, "settings.json");
        if (!File.Exists(settingsFile))
        {
            AppStorage.SaveSettings(AppStorage.LoadSettings());
        }
        Process.Start(new ProcessStartInfo("explorer.exe", $"\"{AppStorage.Folder}\"") { UseShellExecute = true });
    }

    private void RefreshUi()
    {
        _tray.Icon = _lightsOff ? _iconOff : _iconOn;
        SetTooltip(_lightsOff ? "Lights Out – lights are OFF (click to turn on)" : "Lights Out – lights are ON (click to turn off)");
        RefreshMenu();
    }

    private void RefreshMenu()
    {
        _toggleItem.Text = _lightsOff ? "Turn lights ON" : "Turn lights OFF";
        _keepOffItem.Checked = AppStorage.LoadSettings().KeepOffAfterRestartOrSleep;
        _startupItem.Checked = StartupManager.IsEnabled;
    }

    private void SetTooltip(string text) => _tray.Text = text.Length > 63 ? text[..63] : text;

    private static Icon LoadIcon(string name)
    {
        using Stream stream = typeof(TrayApp).Assembly.GetManifestResourceStream(name)
                              ?? throw new InvalidOperationException($"Missing resource {name}");
        return new Icon(stream, SystemInformation.SmallIconSize);
    }

    protected override void ExitThreadCore()
    {
        SystemEvents.PowerModeChanged -= OnPowerModeChanged;
        _tray.Visible = false;
        _tray.Dispose();
        _iconOn.Dispose();
        _iconOff.Dispose();
        base.ExitThreadCore();
    }
}
