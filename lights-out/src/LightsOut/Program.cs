namespace LightsOut;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        // Only one Lights Out icon in the tray at a time.
        using var mutex = new Mutex(true, @"Local\LightsOut.SingleInstance", out bool isFirstInstance);
        if (!isFirstInstance)
        {
            return;
        }

        bool launchedAtStartup = args.Any(a => a.Equals(StartupManager.StartupArgument, StringComparison.OrdinalIgnoreCase));

        ApplicationConfiguration.Initialize();
        Application.Run(new TrayApp(launchedAtStartup));
    }
}
