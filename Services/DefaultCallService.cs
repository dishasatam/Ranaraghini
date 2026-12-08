using Ranaraghini.Models;

namespace Ranaraghini.Services;

public class DefaultCallService : ICallService
{
    private List<EmergencyContact> _queue = new();
    private int _currentIndex = -1;
    private bool _isSequenceRunning = false;

    public event Action<EmergencyContact?>? CallStateChanged;

    public bool IsSequenceRunning => _isSequenceRunning;

    public EmergencyContact? CurrentCallingContact =>
        (_currentIndex >= 0 && _currentIndex < _queue.Count) ? _queue[_currentIndex] : null;

    public EmergencyContact? NextCallingContact =>
        (_currentIndex + 1 < _queue.Count) ? _queue[_currentIndex + 1] : null;

    public void MakePhoneCall(string number)
    {
        Console.WriteLine($"[DefaultCallService] Simulating direct phone call to: {number}");
    }

    public void StartPriorityCallSequence(List<EmergencyContact> contacts)
    {
        if (contacts == null || contacts.Count == 0) return;

        _queue = contacts.OrderBy(x => x.Priority).ToList();
        _currentIndex = -1;
        _isSequenceRunning = true;

        CallNextPriority();
    }

    public void StopPriorityCallSequence()
    {
        _isSequenceRunning = false;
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
            MakePhoneCall(contact.PhoneNumber);
            CallStateChanged?.Invoke(contact);
        }
        else
        {
            // All priority contacts have been called
            StopPriorityCallSequence();
        }
    }
}
