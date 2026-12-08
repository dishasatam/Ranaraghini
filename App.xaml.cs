using Ranaraghini.Services;

namespace Ranaraghini
{
    public partial class App : Application
    {
        private readonly ShakeDetectionService? _shakeDetectionService;

        public App()
        {
            InitializeComponent();

            try
            {
                var services = IPlatformApplication.Current?.Services;
                _shakeDetectionService = services?.GetService<ShakeDetectionService>();

                if (Preferences.Get("ShakeDetection", false))
                {
                    _shakeDetectionService?.Start();
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[App] Initialization warning: {ex.Message}");
            }
        }

        protected override Window CreateWindow(IActivationState? activationState)
        {
            var page = new MainPage();
            var window = new Window(page)
            {
                Title = "Ranaraghini - Women Safety App",
                Width = 1150,
                Height = 850
            };
            return window;
        }
    }
}
