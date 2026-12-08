using System.Net.Http.Headers;
using Newtonsoft.Json.Linq;
using Ranaraghini.Models;

#if ANDROID
using Ranaraghini.Platforms.Android.Services;
#endif

namespace Ranaraghini.Services;

public class VoiceMessageService
{
    private readonly HttpClient _httpClient;
    private readonly ApiSmsService _apiSmsService;

#if ANDROID
    private readonly AndroidSmsService _androidSmsService;

    public VoiceMessageService(
        ApiSmsService apiSmsService,
        AndroidSmsService androidSmsService)
    {
        _httpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        _apiSmsService = apiSmsService;
        _androidSmsService = androidSmsService;
    }
#else
    public VoiceMessageService(ApiSmsService apiSmsService)
    {
        _httpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        _apiSmsService = apiSmsService;
    }
#endif

    /// <summary>
    /// Uploads the recorded voice message to generate a public listening link
    /// </summary>
    public async Task<string?> UploadVoiceMessageAsync(string? localAudioPath)
    {
        if (string.IsNullOrWhiteSpace(localAudioPath) || !File.Exists(localAudioPath))
        {
            return null;
        }

        try
        {
            using var form = new MultipartFormDataContent();
            using var fileStream = File.OpenRead(localAudioPath);
            using var streamContent = new StreamContent(fileStream);

            streamContent.Headers.ContentType = new MediaTypeHeaderValue("audio/m4a");
            string fileName = Path.GetFileName(localAudioPath);
            form.Add(streamContent, "file", fileName);

            var response = await _httpClient.PostAsync("https://tmpfiles.org/api/v1/upload", form);

            if (response.IsSuccessStatusCode)
            {
                string json = await response.Content.ReadAsStringAsync();
                var parsed = JObject.Parse(json);
                string? rawUrl = parsed["data"]?["url"]?.ToString();

                if (!string.IsNullOrEmpty(rawUrl))
                {
                    // Convert to direct inline stream/download link (e.g. tmpfiles.org/dl/...)
                    string directPlayUrl = rawUrl.Replace("tmpfiles.org/", "tmpfiles.org/dl/");
                    Console.WriteLine($"[VoiceMessageService] Voice audio hosted at: {directPlayUrl}");
                    return directPlayUrl;
                }
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[VoiceMessageService] Upload exception: {ex.Message}");
        }

        return null;
    }

    /// <summary>
    /// Broadcasts the voice message link and live GPS location to all emergency contacts via SMS & automated voice
    /// </summary>
    public async Task<int> BroadcastEmergencyAlertsAsync(
        List<EmergencyContact> contacts,
        string? audioUrl,
        string? locationUrl,
        string triggerSource)
    {
        if (contacts == null || contacts.Count == 0) return 0;

        string voiceSegment = !string.IsNullOrEmpty(audioUrl)
            ? $"🎙️ Listen to my live Voice Distress Message: {audioUrl}\n"
            : "🎙️ [Emergency voice message recorded & saved on device]\n";

        string locationSegment = !string.IsNullOrEmpty(locationUrl)
            ? $"📍 Live GPS: {locationUrl}\n"
            : "";

        string smsMessage = $"🚨 EMERGENCY DISTRESS ALERT!\n" +
                            $"Trigger: {triggerSource}\n" +
                            $"I am in danger and need immediate help!\n" +
                            $"{voiceSegment}" +
                            $"{locationSegment}" +
                            $"PLEASE CALL ME OR SEND HELP NOW!";

        int successCount = 0;

        foreach (var contact in contacts)
        {
            bool sent = false;

#if ANDROID
            // 1. Cellular SIM direct SMS (works completely offline)
            sent = _androidSmsService.SendSms(contact.PhoneNumber, smsMessage);
#endif

            // 2. Online Fast2SMS fallback
            bool apiSent = await _apiSmsService.SendSms(contact.PhoneNumber, smsMessage);
            if (sent || apiSent) successCount++;

            // 3. Automated Voice Call Alert via Fast2SMS
            _ = Task.Run(async () =>
            {
                try
                {
                    await _apiSmsService.SendVoiceCall(
                        contact.PhoneNumber,
                        "Emergency SOS alert. Your family member is in danger. Check SMS for live location and voice message.");
                }
                catch { }
            });
        }

        return successCount;
    }

    /// <summary>
    /// Shares the native audio recording file via Android share sheet / WhatsApp
    /// </summary>
    public async Task ShareNativeAudioFileAsync(string localAudioPath)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(localAudioPath) || !File.Exists(localAudioPath))
                return;

            await Share.Default.RequestAsync(new ShareFileRequest
            {
                Title = "🚨 Emergency Voice Distress Message",
                File = new ShareFile(localAudioPath)
            });
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[VoiceMessageService] Share error: {ex.Message}");
        }
    }
}
