namespace Ranaraghini.Services;

public static class AlertHelper
{
    public static async Task ShowAlertAsync(string title, string message, string cancel = "OK")
    {
        try
        {
            Page? page = null;
            if (Application.Current?.Windows != null && Application.Current.Windows.Count > 0)
            {
                page = Application.Current.Windows[0].Page;
            }
            if (page == null && Application.Current != null)
            {
                page = Application.Current.MainPage;
            }

            if (page != null)
            {
                await MainThread.InvokeOnMainThreadAsync(async () =>
                {
                    await page.DisplayAlert(title, message, cancel);
                });
            }
            else
            {
                Console.WriteLine($"[Alert - {title}]: {message}");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"DisplayAlert error: {ex.Message}");
        }
    }
}
