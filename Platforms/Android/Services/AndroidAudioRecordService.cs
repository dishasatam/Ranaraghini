#if ANDROID
using Android.Content;
using Android.Media;
using Android.OS;
using Ranaraghini.Services;

namespace Ranaraghini.Platforms.Android.Services;

public class AndroidAudioRecordService : IAudioRecordService
{
    private MediaRecorder? _mediaRecorder;
    private string? _currentFilePath;
    private bool _isRecording;

    public bool IsRecording => _isRecording;

    public Task<string?> StartRecordingAsync(string? customFileName = null)
    {
        try
        {
            if (_isRecording)
            {
                StopRecordingInternal();
            }

            string fileName = customFileName ?? $"VoiceSOS_{DateTime.Now:yyyyMMdd_HHmmss}.m4a";
            string folder = FileSystem.AppDataDirectory;
            _currentFilePath = Path.Combine(folder, fileName);

            var context = global::Android.App.Application.Context;

            if (Build.VERSION.SdkInt >= BuildVersionCodes.S)
            {
                _mediaRecorder = new MediaRecorder(context);
            }
            else
            {
#pragma warning disable CS0618
                _mediaRecorder = new MediaRecorder();
#pragma warning restore CS0618
            }

            _mediaRecorder.SetAudioSource(AudioSource.Mic);
            _mediaRecorder.SetOutputFormat(OutputFormat.Mpeg4);
            _mediaRecorder.SetAudioEncoder(AudioEncoder.Aac);
            _mediaRecorder.SetAudioEncodingBitRate(128000);
            _mediaRecorder.SetAudioSamplingRate(44100);
            _mediaRecorder.SetOutputFile(_currentFilePath);

            _mediaRecorder.Prepare();
            _mediaRecorder.Start();
            _isRecording = true;

            return Task.FromResult<string?>(_currentFilePath);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AudioRecordService] Start error: {ex.Message}");
            _isRecording = false;
            return Task.FromResult<string?>(null);
        }
    }

    public Task<string?> StopRecordingAsync()
    {
        StopRecordingInternal();
        return Task.FromResult(_currentFilePath);
    }

    private void StopRecordingInternal()
    {
        try
        {
            if (_isRecording && _mediaRecorder != null)
            {
                _mediaRecorder.Stop();
                _mediaRecorder.Reset();
                _mediaRecorder.Release();
                _mediaRecorder.Dispose();
                _mediaRecorder = null;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AudioRecordService] Stop error: {ex.Message}");
        }
        finally
        {
            _isRecording = false;
        }
    }

    public async Task<string?> RecordClipAsync(int durationSeconds)
    {
        try
        {
            var path = await StartRecordingAsync();
            if (path == null)
                return null;

            await Task.Delay(durationSeconds * 1000);
            return await StopRecordingAsync();
        }
        catch
        {
            return null;
        }
    }
}
#endif
