using Ranaraghini.Data;
using Ranaraghini.Models;

#if ANDROID
using Ranaraghini.Platforms.Android.Services;
#endif

namespace Ranaraghini.Services;

public class SosService
{
    private readonly LocationService _locationService;
    private readonly ICallService _callService;
    private readonly IAudioRecordService _audioRecordService;
    private readonly VoiceMessageService _voiceMessageService;
    private readonly AppDatabase _database;

#if ANDROID
    private readonly AndroidSmsService _androidSmsService;

    public SosService(
        LocationService locationService,
        ICallService callService,
        IAudioRecordService audioRecordService,
        VoiceMessageService voiceMessageService,
        AppDatabase database,
        AndroidSmsService androidSmsService)
    {
        _locationService = locationService;
        _callService = callService;
        _audioRecordService = audioRecordService;
        _voiceMessageService = voiceMessageService;
        _database = database;
        _androidSmsService = androidSmsService;
    }
#else
    public SosService(
        LocationService locationService,
        ICallService callService,
        IAudioRecordService audioRecordService,
        VoiceMessageService voiceMessageService,
        AppDatabase database)
    {
        _locationService = locationService;
        _callService = callService;
        _audioRecordService = audioRecordService;
        _voiceMessageService = voiceMessageService;
        _database = database;
    }
#endif

    // ==========================================
    // UNIFIED REAL-LIFE EMERGENCY SOS DISPATCHER
    // ==========================================
    public async Task<bool> TriggerEmergencySosAsync(string triggerSource = "Manual SOS", bool recordVoice = true)
    {
        try
        {
            // 1. Retrieve Contacts & Order by Priority
            var rawContacts = await _database.GetContactsAsync();
            if (rawContacts == null || rawContacts.Count == 0)
            {
                await AlertHelper.ShowAlertAsync(
                    "SOS Alert Logged",
                    "SOS triggered, but no emergency contacts are registered. Please add contacts in the Contacts screen.",
                    "OK");
                return false;
            }

            var priorityContacts = rawContacts.OrderBy(x => x.Priority).ToList();

            // 2. Fetch Live GPS Location (in parallel)
            bool liveLocationEnabled = Preferences.Get("LiveLocation", true);
            string? locationUrl = null;

            if (liveLocationEnabled)
            {
                var location = await _locationService.GetCurrentLocation();
                if (location != null)
                {
                    locationUrl = $"https://maps.google.com/?q={location.Latitude},{location.Longitude}";
                }
            }

            // 3. Record Emergency Voice Message & Broadcast
            _ = Task.Run(async () =>
            {
                try
                {
                    string? localAudioPath = null;
                    string? publicVoiceUrl = null;

                    bool voiceSosEnabled = Preferences.Get("VoiceSOS", true);
                    if (recordVoice || voiceSosEnabled)
                    {
                        // Record 8 seconds of distress audio from microphone
                        localAudioPath = await _audioRecordService.RecordClipAsync(8);

                        if (!string.IsNullOrEmpty(localAudioPath))
                        {
                            // Upload audio to generate direct playable web link
                            publicVoiceUrl = await _voiceMessageService.UploadVoiceMessageAsync(localAudioPath);
                        }
                    }

                    // 4. Send Voice Message & GPS to all family contacts
                    int sentCount = await _voiceMessageService.BroadcastEmergencyAlertsAsync(
                        priorityContacts,
                        publicVoiceUrl,
                        locationUrl,
                        triggerSource);

                    // 5. Record SMS and Voice alert in Database
                    string audioLog = !string.IsNullOrEmpty(publicVoiceUrl)
                        ? $"🎙️ Voice Msg: {publicVoiceUrl}"
                        : (localAudioPath != null ? "🎙️ Voice audio recorded locally" : "");

                    await _database.SaveAlertAsync(new AlertHistory
                    {
                        Message = $"🚨 SOS Broadcast ({triggerSource}). Alerts sent: {sentCount}. {audioLog}",
                        AlertTime = DateTime.Now
                    });

                    foreach (var contact in priorityContacts)
                    {
                        await _database.SaveSmsHistoryAsync(new SmsHistory
                        {
                            PhoneNumber = contact.PhoneNumber,
                            Message = $"[SOS Voice Alert] Live audio: {publicVoiceUrl ?? "Recorded on device"} | GPS: {locationUrl ?? "N/A"}",
                            SentTime = DateTime.Now
                        });
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[SosService] Background voice dispatch error: {ex.Message}");
                }
            });

            // 6. Automated Priority Calling Chain
            // Dials Priority 1 immediately, then automatically advances to Priority 2, 3...
            bool autoCallEnabled = Preferences.Get("AutoCall", true);
            if (autoCallEnabled && priorityContacts.Count > 0)
            {
                _callService.StartPriorityCallSequence(priorityContacts);
            }

            return true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[SosService] SOS execution error: {ex.Message}");
            return false;
        }
    }

    public void CallNextPriorityContact()
    {
        _callService.CallNextPriority();
    }

    public void StopPriorityCalling()
    {
        _callService.StopPriorityCallSequence();
    }
}
