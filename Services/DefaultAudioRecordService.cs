namespace Ranaraghini.Services;

public class DefaultAudioRecordService : IAudioRecordService
{
    private bool _isRecording;
    private string? _currentFilePath;

    public bool IsRecording => _isRecording;

    public async Task<string?> StartRecordingAsync(string? customFileName = null)
    {
        try
        {
            _isRecording = true;
            string fileName = customFileName ?? $"VoiceSOS_{DateTime.Now:yyyyMMdd_HHmmss}.m4a";
            string folder = FileSystem.AppDataDirectory;
            _currentFilePath = Path.Combine(folder, fileName);

            // Create a mock audio placeholder on non-Android systems
            if (!File.Exists(_currentFilePath))
            {
                await File.WriteAllBytesAsync(_currentFilePath, new byte[] { 0x52, 0x49, 0x46, 0x46 });
            }

            return _currentFilePath;
        }
        catch
        {
            return null;
        }
    }

    public Task<string?> StopRecordingAsync()
    {
        _isRecording = false;
        return Task.FromResult(_currentFilePath);
    }

    public async Task<string?> RecordClipAsync(int durationSeconds)
    {
        string? path = await StartRecordingAsync();
        await Task.Delay(durationSeconds * 1000);
        return await StopRecordingAsync();
    }
}
