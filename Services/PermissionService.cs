using Microsoft.Maui.ApplicationModel;

namespace Ranaraghini.Services;

public class PermissionService
{
    public async Task<bool> RequestPermissions()
    {
        try
        {
            var locationStatus = await Permissions.RequestAsync<Permissions.LocationWhenInUse>();
            var phoneStatus = await Permissions.RequestAsync<Permissions.Phone>();
            var micStatus = await Permissions.RequestAsync<Permissions.Microphone>();
            var smsStatus = await Permissions.RequestAsync<Permissions.Sms>();

            await AlertHelper.ShowAlertAsync(
                "Safety Permissions",
                $"Permissions Configured:\n• Location: {locationStatus}\n• Phone: {phoneStatus}\n• Microphone: {micStatus}\n• SMS: {smsStatus}",
                "OK");

            return true;
        }
        catch (Exception ex)
        {
            await AlertHelper.ShowAlertAsync(
                "Permission Error",
                ex.Message,
                "OK");

            return false;
        }
    }
}
