using System.Net.Http;

namespace Ranaraghini.Services;

public class ApiSmsService
{
    private readonly HttpClient _httpClient;
    private const string ApiKey = "QehWtOtI0QRnEYNI5b4g8ZjApudWbYFhtQEAXgW0vRIWEmbYwLwr7FDqbR30";

    public ApiSmsService()
    {
        _httpClient = new HttpClient();
    }

    public async Task<bool> SendSms(string phoneNumber, string message)
    {
        try
        {
            _httpClient.DefaultRequestHeaders.Clear();
            _httpClient.DefaultRequestHeaders.Add("authorization", ApiKey);

            var content = new FormUrlEncodedContent(new[]
            {
                new KeyValuePair<string, string>("message", message),
                new KeyValuePair<string, string>("language", "english"),
                new KeyValuePair<string, string>("route", "q"),
                new KeyValuePair<string, string>("numbers", phoneNumber)
            });

            var response = await _httpClient.PostAsync(
                "https://www.fast2sms.com/dev/bulkV2",
                content);

            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>
    /// Automated Voice Call delivery via Fast2SMS Voice API
    /// Plays an emergency automated distress call directly to family contacts
    /// </summary>
    public async Task<bool> SendVoiceCall(string phoneNumber, string voiceText)
    {
        try
        {
            _httpClient.DefaultRequestHeaders.Clear();
            _httpClient.DefaultRequestHeaders.Add("authorization", ApiKey);

            var content = new FormUrlEncodedContent(new[]
            {
                new KeyValuePair<string, string>("variables_values", voiceText),
                new KeyValuePair<string, string>("route", "otp"),
                new KeyValuePair<string, string>("numbers", phoneNumber)
            });

            var response = await _httpClient.PostAsync(
                "https://www.fast2sms.com/dev/voice",
                content);

            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }
}
