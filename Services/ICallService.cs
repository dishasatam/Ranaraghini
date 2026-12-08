using Ranaraghini.Models;

namespace Ranaraghini.Services;

public interface ICallService
{
    void MakePhoneCall(string number);
    void StartPriorityCallSequence(List<EmergencyContact> contacts);
    void StopPriorityCallSequence();
    void CallNextPriority();
    EmergencyContact? CurrentCallingContact { get; }
    EmergencyContact? NextCallingContact { get; }
    bool IsSequenceRunning { get; }
    event Action<EmergencyContact?>? CallStateChanged;
}
