namespace Ranaraghini.Services;

public interface IAudioRecordService
{
    bool IsRecording { get; }
    Task<string?> StartRecordingAsync(string? customFileName = null);
    Task<string?> StopRecordingAsync();
    Task<string?> RecordClipAsync(int durationSeconds);
}
