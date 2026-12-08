#if ANDROID
using Android.App;
using Android.Content;
using Android.OS;
using Android.Telephony;
using Ranaraghini.Models;
using Ranaraghini.Services;

namespace Ranaraghini.Platforms.Android.Services;

public class AndroidCallService : ICallService
{
    private List<EmergencyContact> _queue = new();
    private int _currentIndex = -1;
    private bool _isSequenceRunning = false;
    private bool _wasCallActive = false;
    private DateTime _lastCallStartTime = DateTime.MinValue;

    public event Action<EmergencyContact?>? CallStateChanged;

    public bool IsSequenceRunning => _isSequenceRunning;

    public EmergencyContact? CurrentCallingContact =>
        (_currentIndex >= 0 && _currentIndex < _queue.Count) ? _queue[_currentIndex] : null;

    public EmergencyContact? NextCallingContact =>
        (_currentIndex + 1 < _queue.Count) ? _queue[_currentIndex + 1] : null;

    public void MakePhoneCall(string number)
    {
        if (string.IsNullOrWhiteSpace(number))
            return;

        string cleanNumber = number.Trim().Replace(" ", "").Replace("-", "");

        try
        {
            _wasCallActive = true;
            _lastCallStartTime = DateTime.Now;

            // Attempt direct call (requires CALL_PHONE permission)
            Intent callIntent = new Intent(Intent.ActionCall);
            callIntent.SetData(global::Android.Net.Uri.Parse($"tel:{cleanNumber}"));
            callIntent.SetFlags(ActivityFlags.NewTask);
            Application.Context.StartActivity(callIntent);
        }
        catch
        {
            try
            {
                // Fallback to ActionDial (always safe, does not require special runtime permissions)
                Intent dialIntent = new Intent(Intent.ActionDial);
                dialIntent.SetData(global::Android.Net.Uri.Parse($"tel:{cleanNumber}"));
                dialIntent.SetFlags(ActivityFlags.NewTask);
                Application.Context.StartActivity(dialIntent);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[AndroidCallService] Failed to dial {cleanNumber}: {ex.Message}");
            }
        }
    }

    public void StartPriorityCallSequence(List<EmergencyContact> contacts)
    {
        if (contacts == null || contacts.Count == 0) return;

        _queue = contacts.OrderBy(x => x.Priority).ToList();
        _currentIndex = -1;
        _isSequenceRunning = true;
        _wasCallActive = false;

        CallNextPriority();
    }

    public void StopPriorityCallSequence()
    {
        _isSequenceRunning = false;
        _wasCallActive = false;
        _queue.Clear();
        _currentIndex = -1;
        CallStateChanged?.Invoke(null);
    }

    public void CallNextPriority()
    {
        if (!_isSequenceRunning || _queue.Count == 0) return;

        _currentIndex++;

        if (_currentIndex < _queue.Count)
        {
            var contact = _queue[_currentIndex];
            CallStateChanged?.Invoke(contact);
            MakePhoneCall(contact.PhoneNumber);
        }
        else
        {
            // All priority contacts have been called in order
            StopPriorityCallSequence();
        }
    }

    /// <summary>
    /// Invoked when the user returns to Ranaraghini from the phone call
    /// or when Android detects call termination.
    /// </summary>
    public void OnAppOrCallResumed()
    {
        if (!_isSequenceRunning) return;

        // If a call was initiated and at least 3 seconds have passed, proceed to next priority
        if (_wasCallActive && (DateTime.Now - _lastCallStartTime).TotalSeconds >= 3)
        {
            _wasCallActive = false;

            if (NextCallingContact != null)
            {
                // Schedule next call in 2 seconds to give user seamless transition
                _ = Task.Run(async () =>
                {
                    await Task.Delay(2000);
                    if (_isSequenceRunning)
                    {
                        MainThread.BeginInvokeOnMainThread(() =>
                        {
                            CallNextPriority();
                        });
                    }
                });
            }
            else
            {
                StopPriorityCallSequence();
            }
        }
    }
}
#endif
