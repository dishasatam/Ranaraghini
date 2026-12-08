# 🛡️ Ranaraghini — Women Safety & Emergency Assistance

**Ranaraghini** is a cross-platform **.NET 9 MAUI Blazor Hybrid** women's safety application built for **Android** and **Windows**, with a **live Laptop & Mobile responsive Web Demo** hosted on GitHub Pages so anyone can preview and test it directly in their browser.

---

## 🌐 Live Responsive Demo (Laptop & Mobile)

👉 **Open Live Demo:** [https://dishasatam.github.io/Ranaraghini/](https://dishasatam.github.io/Ranaraghini/)

### What Anyone Can Test Live
- **Responsive Laptop & Mobile Views:** Automatically adapts to mobile screens (`<= 768px` with sticky header & hamburger navigation drawer) and laptop screens (persistent sidebar & multi-column grids). Includes a **💻 Laptop / 📱 Mobile** switcher bar on desktop so anyone can inspect both layouts immediately.
- **Voice SOS & 3x Power Button Trigger:** Tap **SOS**, **Voice SOS → Simulate "HELP!"**, or **🔘 3x Power SOS** to capture a voice distress clip (live mic via `MediaRecorder` or playable distress audio fallback), attach live GPS coordinates, generate the family SMS preview, and run the sequential priority calling chain.
- **Sequential Priority Calling:** Automatically dials **Priority 1 ➔ Priority 2 ➔ Priority 3** family contacts in order.
- **Emergency Contacts (Priority 1–5):** Add, edit, delete, and call trusted family contacts.
- **Audible Emergency Siren:** Web Audio API high-decibel oscillating alarm.
- **Live GPS Tracking & Nearby Police:** Browser geolocation + Google Maps search and instant emergency helplines (`112`, `1091`, `100`, `181`).

---

## 📱 Real-World Native App Capabilities (`.NET MAUI + Android`)

- **3x Power Button Hardware Receiver (`PowerButtonReceiver.cs`):** Captures 3 power button presses within 3.5 seconds (`Intent.ActionScreenOn` / `ActionScreenOff`), triggers haptic feedback, records 8s microphone audio (`MediaRecorder`), uploads a streamable audio link (`VoiceMessageService.cs`), broadcasts dual-channel SMS, and initiates priority calling.
- **Dual-Channel SMS Redundancy (`AndroidSmsService.cs` + `ApiSmsService.cs`):** Sends multipart offline cellular SIM SMS + Fast2SMS online SMS & automated voice calls.
- **Sequential Priority Auto-Calling (`AndroidCallService.cs` + `MainActivity.cs`):** Automatically progresses from Priority 1 to Priority 2, 3... when calls finish or go unanswered.
- **Accelerometer Shake Detection (`ShakeDetectionService.cs`):** Triggers distress SOS on rapid phone shaking.

---

## 💻 Running the Native App Locally (Windows)

Run `preview.bat`:
- Press **`1`** to build and launch the **Windows Desktop** app.
- Press **`2`** to deploy to an **Android Phone / Android Studio Emulator**.
