using Microsoft.Maui.Devices.Sensors;
using System.Text.Json;

namespace Ranaraghini.Services;

public class LocationService
{
    // GET GPS LOCATION

    public async Task<Location?> GetCurrentLocation()
    {
        try
        {
            GeolocationRequest request =
                new GeolocationRequest(
                    GeolocationAccuracy.Medium,
                    TimeSpan.FromSeconds(5));

            var loc = await Geolocation.Default
                .GetLocationAsync(request);

            if (loc != null) return loc;

            // Fallback to last known location
            loc = await Geolocation.Default.GetLastKnownLocationAsync();
            if (loc != null) return loc;

            // Default safe fallback coordinate for preview/testing if device GPS is unavailable
            return new Location(19.0760, 72.8777);
        }
        catch
        {
            // Default safe fallback coordinate for preview/testing
            return new Location(19.0760, 72.8777);
        }
    }

    // GET EXACT ADDRESS

    public async Task<string> GetExactAddress(
        double latitude,
        double longitude)
    {
        try
        {
            string url =
                $"https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat={latitude}&lon={longitude}";

            using HttpClient client = new();

            client.DefaultRequestHeaders.Add(
                "User-Agent",
                "RanaraghiniApp");

            string response =
                await client.GetStringAsync(url);

            using JsonDocument json =
                JsonDocument.Parse(response);

            JsonElement root =
                json.RootElement;

            if (root.TryGetProperty(
                "display_name",
                out JsonElement address))
            {
                return address.GetString()
                    ?? "Address Not Found";
            }

            return "Address Not Found";
        }
        catch
        {
            return "Unable To Fetch Address";
        }
    }
}