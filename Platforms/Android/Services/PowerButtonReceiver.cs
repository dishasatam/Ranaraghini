#if ANDROID
using Android.App;
using Android.Content;
using Android.OS;
using Ranaraghini.Services;

namespace Ranaraghini.Platforms.Android.Services;

[BroadcastReceiver(Enabled = true, Exported = true)]
public class PowerButtonReceiver : BroadcastReceiver
{
    private static int _pressCount = 0;
    private static long _lastPressTime = 0;
    private const int TIME_THRESHOLD_MS = 3500; // 3.5 seconds window for 3 clicks
    private const int REQUIRED_PRESSES = 3;

    public override void OnReceive(Context? context, Intent? intent)
    {
        if (intent == null) return;

        string action = intent.Action ?? "";
        if (action == Intent.ActionScreenOn || action == Intent.ActionScreenOff)
        {
            long currentTime = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

            if (currentTime - _lastPressTime > TIME_THRESHOLD_MS)
            {
                // Reset counter if too much time has passed
                _pressCount = 1;
            }
            else
            {
                _pressCount++;
            }

            _lastPressTime = currentTime;

            if (_pressCount >= REQUIRED_PRESSES)
            {
                _pressCount = 0; // Reset after trigger

                // Trigger emergency power-button voice SOS
                _ = Task.Run(async () =>
                {
                    try
                    {
                        // Haptic vibration feedback
                        try
                        {
                            Vibration.Default.Vibrate(TimeSpan.FromMilliseconds(600));
                        }
                        catch { }

                        // Resolve SosService from MAUI ServiceProvider
                        var services = IPlatformApplication.Current?.Services;
                        var sosService = services?.GetService<SosService>();

                        if (sosService != null)
                        {
                            await sosService.TriggerEmergencySosAsync(
                                triggerSource: "Power Button Distress Trigger",
                                recordVoice: true);
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[PowerButtonReceiver] Error during SOS execution: {ex.Message}");
                    }
                });
            }
        }
    }
}
#endif
