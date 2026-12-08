using Ranaraghini.Services;

namespace Ranaraghini.Services;

public class ShakeDetectionService
{
    private readonly IServiceProvider _serviceProvider;
    private bool _isMonitoring = false;
    private DateTime _lastShakeTime = DateTime.MinValue;
    private const int DEBOUNCE_SECONDS = 5;

    public ShakeDetectionService(IServiceProvider serviceProvider)
    {
        _serviceProvider = serviceProvider;
    }

    public void Start()
    {
        try
        {
            if (_isMonitoring) return;

            if (Accelerometer.Default.IsSupported)
            {
                Accelerometer.Default.ShakeDetected += OnShakeDetected;
                Accelerometer.Default.Start(SensorSpeed.UI);
                _isMonitoring = true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ShakeDetectionService] Start failed: {ex.Message}");
        }
    }

    public void Stop()
    {
        try
        {
            if (!_isMonitoring) return;

            if (Accelerometer.Default.IsSupported)
            {
                Accelerometer.Default.ShakeDetected -= OnShakeDetected;
                Accelerometer.Default.Stop();
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ShakeDetectionService] Stop failed: {ex.Message}");
        }
        finally
        {
            _isMonitoring = false;
        }
    }

    private void OnShakeDetected(object? sender, EventArgs e)
    {
        if ((DateTime.Now - _lastShakeTime).TotalSeconds < DEBOUNCE_SECONDS)
        {
            return;
        }

        _lastShakeTime = DateTime.Now;

        // Check if shake detection is active in user settings
        bool isEnabled = Preferences.Get("ShakeDetection", false);
        if (!isEnabled)
        {
            return;
        }

        _ = Task.Run(async () =>
        {
            try
            {
                try
                {
                    Vibration.Default.Vibrate(TimeSpan.FromMilliseconds(500));
                }
                catch { }

                var sosService = _serviceProvider.GetService<SosService>();
                if (sosService != null)
                {
                    await sosService.TriggerEmergencySosAsync(
                        triggerSource: "Violent Shake Detection Trigger",
                        recordVoice: true);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ShakeDetectionService] Trigger failed: {ex.Message}");
            }
        });
    }
}
