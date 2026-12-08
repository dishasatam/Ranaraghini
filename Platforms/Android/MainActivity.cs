using Android.App;
using Android.Content;
using Android.Content.PM;
using Android.OS;
using Ranaraghini.Platforms.Android.Services;

namespace Ranaraghini
{
    [Activity(Theme = "@style/Maui.SplashTheme", MainLauncher = true, ConfigurationChanges = ConfigChanges.ScreenSize | ConfigChanges.Orientation | ConfigChanges.UiMode | ConfigChanges.ScreenLayout | ConfigChanges.SmallestScreenSize | ConfigChanges.Density)]
    public class MainActivity : MauiAppCompatActivity
    {
        private PowerButtonReceiver? _powerButtonReceiver;

        protected override void OnCreate(Bundle? savedInstanceState)
        {
            base.OnCreate(savedInstanceState);

            try
            {
                // Register dynamic broadcast receiver for screen on/off (Power button clicks)
                _powerButtonReceiver = new PowerButtonReceiver();
                var filter = new IntentFilter();
                filter.AddAction(Intent.ActionScreenOn);
                filter.AddAction(Intent.ActionScreenOff);

                RegisterReceiver(_powerButtonReceiver, filter);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[MainActivity] Error registering PowerButtonReceiver: {ex.Message}");
            }
        }

        protected override void OnResume()
        {
            base.OnResume();

            try
            {
                var services = IPlatformApplication.Current?.Services;
                var callService = services?.GetService<ICallService>() as AndroidCallService;
                callService?.OnAppOrCallResumed();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[MainActivity] OnResume warning: {ex.Message}");
            }
        }

        protected override void OnDestroy()
        {
            base.OnDestroy();

            try
            {
                if (_powerButtonReceiver != null)
                {
                    UnregisterReceiver(_powerButtonReceiver);
                    _powerButtonReceiver = null;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[MainActivity] Error unregistering PowerButtonReceiver: {ex.Message}");
            }
        }
    }
}
