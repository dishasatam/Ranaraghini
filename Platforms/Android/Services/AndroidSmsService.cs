#if ANDROID
using Android.App;
using Android.Content;
using Android.OS;
using Android.Telephony;

namespace Ranaraghini.Platforms.Android.Services;

public class AndroidSmsService
{
    public bool SendSms(string phoneNumber, string message)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(phoneNumber) || string.IsNullOrWhiteSpace(message))
                return false;

            // Strip formatting from phone number
            string cleanedNumber = phoneNumber.Trim().Replace(" ", "").Replace("-", "");

            SmsManager? smsManager = null;
            var context = Application.Context;

            if (Build.VERSION.SdkInt >= BuildVersionCodes.S)
            {
                smsManager = context.GetSystemService(Java.Lang.Class.FromType(typeof(SmsManager))) as SmsManager;
            }

#pragma warning disable CS0618
            smsManager ??= SmsManager.Default;
#pragma warning restore CS0618

            if (smsManager == null)
            {
                Console.WriteLine("[AndroidSmsService] Could not obtain SmsManager instance.");
                return false;
            }

            var parts = smsManager.DivideMessage(message);

            if (parts != null && parts.Count > 1)
            {
                smsManager.SendMultipartTextMessage(cleanedNumber, null, parts, null, null);
            }
            else
            {
                smsManager.SendTextMessage(cleanedNumber, null, message, null, null);
            }

            return true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AndroidSmsService] Failed to send SMS to {phoneNumber}: {ex.Message}");
            return false;
        }
    }
}
#endif
