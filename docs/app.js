/* =========================================================
   RANARAGHINI - INTERACTIVE RESPONSIVE WEB DEMO ENGINE
   Works 100% client-side on GitHub Pages (Laptop & Mobile)
   ========================================================= */

(() => {
    const STORAGE_KEY = "ranaraghini_demo_state_v1";

    const DEFAULT_STATE = {
        userEmail: null,
        users: [
            { fullName: "Priya Sharma", email: "priya@ranaraghini.app", password: "demo123" }
        ],
        contacts: [
            { id: 1, name: "Mom (Primary)", phoneNumber: "9876543210", relationship: "Mother", priority: 1 },
            { id: 2, name: "Brother", phoneNumber: "9876543211", relationship: "Brother", priority: 2 },
            { id: 3, name: "Dad", phoneNumber: "9876543212", relationship: "Father", priority: 3 }
        ],
        alerts: [
            {
                id: 1,
                message: "🚨 SOS Broadcast (Power Button Distress Trigger). Sent to 3 guardian(s). 🎙️ Voice Msg recorded (8s). 📍 https://maps.google.com/?q=19.0760,72.8777",
                alertTime: new Date(Date.now() - 3600 * 1000).toLocaleString(),
                hasAudio: true,
                trigger: "Sample Log"
            }
        ],
        settings: {
            liveLocation: true,
            autoCall: true,
            shakeDetection: false,
            voiceSos: true,
            darkMode: true
        },
        location: {
            lat: "19.07600",
            lng: "72.87770",
            address: "Chhatrapati Shivaji Terminus Area, Fort, Mumbai, Maharashtra 400001 (Demo GPS)",
            updatedAt: "Standby"
        }
    };

    let state = loadState();
    let currentRoute = getRouteFromHash();
    let navExpanded = false;
    let isMobileSim = false;
    let isSendingSos = false;
    let sosCountdownText = "";
    let editingContactId = null;
    let contactError = "";
    let voiceListening = false;
    let voiceStatus = "Voice detector is idle. Press Start to begin.";
    let settingsToast = false;
    let authFeedback = { message: "", isError: false };
    let recordedAudioBlobs = {}; // id -> objectURL

    // Web Audio Siren State
    let sirenPlaying = false;
    let sirenCtx = null;
    let sirenOsc = null;
    let sirenGain = null;
    let sirenInterval = null;

    // Priority Call Sequence State
    let callModal = {
        active: false,
        queue: [],
        index: 0,
        smsText: "",
        audioUrl: null,
        audioLabel: "",
        triggerSource: "",
        autoTimer: null,
        singleNumber: null
    };

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return structuredClone(DEFAULT_STATE);
            const parsed = JSON.parse(raw);
            return {
                ...structuredClone(DEFAULT_STATE),
                ...parsed,
                settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
                location: { ...DEFAULT_STATE.location, ...(parsed.location || {}) }
            };
        } catch {
            return structuredClone(DEFAULT_STATE);
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch { }
    }

    function getRouteFromHash() {
        const hash = window.location.hash.replace(/^#/, "");
        return hash || "/";
    }

    function navigate(route) {
        currentRoute = route;
        navExpanded = false;
        authFeedback = { message: "", isError: false };
        contactError = "";
        if (window.location.hash !== `#${route}`) {
            history.pushState(null, "", `#${route}`);
        }
        render();
        const mainContent = document.querySelector(".main-content");
        if (mainContent) mainContent.scrollTop = 0;
    }

    window.addEventListener("hashchange", () => {
        currentRoute = getRouteFromHash();
        navExpanded = false;
        render();
    });

    // ================= AUDIO RECORDING & DISTRESS SYNTHESIS =================
    async function captureVoiceDistressClip(durationMs = 3500) {
        // Attempt real browser MediaRecorder first; fallback cleanly to generated WAV voice sample
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const recorder = new MediaRecorder(stream);
                const chunks = [];
                recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

                const audioPromise = new Promise((resolve) => {
                    recorder.onstop = () => {
                        stream.getTracks().forEach(t => t.stop());
                        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
                        resolve({ url: URL.createObjectURL(blob), source: "Live Microphone" });
                    };
                });

                recorder.start();
                setTimeout(() => {
                    if (recorder.state !== "inactive") recorder.stop();
                }, durationMs);

                return await audioPromise;
            } catch {
                // Mic permission declined or unavailable (common in automated/desktop preview)
            }
        }

        return { url: createDemoDistressWavUrl(), source: "Simulated Voice Capture" };
    }

    function createDemoDistressWavUrl() {
        // Generate a clean 2.5s audible distress tone WAV blob so Play button works anywhere
        const sampleRate = 22050;
        const duration = 2.2;
        const numSamples = Math.floor(sampleRate * duration);
        const buffer = new ArrayBuffer(44 + numSamples * 2);
        const view = new DataView(buffer);

        const writeStr = (offset, str) => {
            for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
        };
        writeStr(0, "RIFF");
        view.setUint32(4, 36 + numSamples * 2, true);
        writeStr(8, "WAVE");
        writeStr(12, "fmt ");
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeStr(36, "data");
        view.setUint32(40, numSamples * 2, true);

        for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            const pulse = (Math.floor(t * 4) % 2 === 0) ? 1 : 0.25;
            const freq = 520 + 220 * Math.sin(2 * Math.PI * 3 * t);
            const sample = Math.sin(2 * Math.PI * freq * t) * 0.35 * pulse;
            view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
        }

        const blob = new Blob([buffer], { type: "audio/wav" });
        return URL.createObjectURL(blob);
    }

    // ================= SIREN ENGINE (WEB AUDIO API) =================
    function toggleSiren(forceStop = false) {
        if (sirenPlaying || forceStop) {
            if (sirenInterval) clearInterval(sirenInterval);
            sirenInterval = null;
            try { sirenOsc?.stop(); } catch { }
            try { sirenCtx?.close(); } catch { }
            sirenOsc = null;
            sirenGain = null;
            sirenCtx = null;
            sirenPlaying = false;
            render();
            return;
        }

        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            sirenCtx = new AudioCtx();
            sirenOsc = sirenCtx.createOscillator();
            sirenGain = sirenCtx.createGain();
            sirenOsc.type = "sawtooth";
            sirenGain.gain.value = 0.14;
            sirenOsc.connect(sirenGain);
            sirenGain.connect(sirenCtx.destination);

            let high = true;
            sirenOsc.frequency.setValueAtTime(880, sirenCtx.currentTime);
            sirenOsc.start();

            sirenInterval = setInterval(() => {
                if (!sirenCtx || !sirenOsc) return;
                high = !high;
                sirenOsc.frequency.exponentialRampToValueAtTime(
                    high ? 980 : 540,
                    sirenCtx.currentTime + 0.35
                );
            }, 400);
            sirenPlaying = true;
        } catch {
            sirenPlaying = true;
        }
        render();
    }

    // ================= SOS & PRIORITY CALL WORKFLOW =================
    async function triggerSosFlow(triggerSource = "Main SOS Button", withCountdown = true) {
        if (isSendingSos) return;
        isSendingSos = true;

        if (withCountdown) {
            for (let i = 3; i >= 1; i--) {
                sosCountdownText = `Activating SOS broadcast in ${i}...`;
                render();
                await sleep(750);
            }
        }

        sosCountdownText = "🎙️ Recording live voice distress clip & acquiring GPS...";
        render();

        const [clip] = await Promise.all([
            captureVoiceDistressClip(2400),
            refreshGeolocation(true)
        ]);

        const sortedContacts = [...state.contacts].sort((a, b) => a.priority - b.priority);
        const alertId = Date.now();
        if (clip?.url) recordedAudioBlobs[alertId] = clip.url;

        const mapsUrl = `https://maps.google.com/?q=${state.location.lat},${state.location.lng}`;
        const demoVoiceLink = `https://tmpfiles.org/dl/VoiceSOS_${alertId}.m4a`;

        const smsText =
            `🚨 EMERGENCY DISTRESS ALERT!\n` +
            `Trigger: ${triggerSource}\n` +
            `I am in danger and need immediate help!\n` +
            `🎙️ Listen to my live Voice Message: ${demoVoiceLink}\n` +
            `📍 Live GPS: ${mapsUrl}\n` +
            `PLEASE CALL ME OR SEND HELP NOW!`;

        state.alerts.unshift({
            id: alertId,
            message: `🚨 SOS Broadcast (${triggerSource}). Dispatched to ${sortedContacts.length} guardian(s). 🎙️ Audio (${clip.source}) | 📍 ${mapsUrl}`,
            alertTime: new Date().toLocaleString(),
            hasAudio: true,
            trigger: triggerSource
        });
        saveState();

        sosCountdownText = "";
        isSendingSos = false;

        if (sortedContacts.length === 0) {
            showInfoModal(
                "SOS Alert Logged",
                "SOS triggered, but no emergency contacts are saved yet. Add guardians in the Contacts page to dispatch SMS & priority calls."
            );
            render();
            return;
        }

        startPriorityCallModal(sortedContacts, smsText, clip.url, clip.source, triggerSource);
        render();
    }

    function startPriorityCallModal(contacts, smsText, audioUrl, audioLabel, triggerSource) {
        clearCallTimer();
        callModal = {
            active: true,
            queue: contacts,
            index: 0,
            smsText,
            audioUrl,
            audioLabel,
            triggerSource,
            singleNumber: null,
            autoTimer: null
        };

        if (state.settings.autoCall && contacts.length > 1) {
            scheduleAutoAdvance();
        }
        renderModal();
    }

    function startSingleCallModal(label, number) {
        clearCallTimer();
        callModal = {
            active: true,
            queue: [{ name: label, phoneNumber: number, relationship: "Emergency Helpline", priority: 1 }],
            index: 0,
            smsText: "",
            audioUrl: null,
            audioLabel: "",
            triggerSource: "Direct Dial",
            singleNumber: number,
            autoTimer: null
        };
        renderModal();
    }

    function scheduleAutoAdvance() {
        clearCallTimer();
        callModal.autoTimer = setTimeout(() => {
            if (callModal.active && callModal.index + 1 < callModal.queue.length) {
                advancePriorityCall();
            }
        }, 6500);
    }

    function advancePriorityCall() {
        clearCallTimer();
        if (callModal.index + 1 < callModal.queue.length) {
            callModal.index++;
            if (state.settings.autoCall && callModal.index + 1 < callModal.queue.length) {
                scheduleAutoAdvance();
            }
            renderModal();
        } else {
            closeModal();
        }
    }

    function clearCallTimer() {
        if (callModal.autoTimer) {
            clearTimeout(callModal.autoTimer);
            callModal.autoTimer = null;
        }
    }

    function closeModal() {
        clearCallTimer();
        callModal.active = false;
        infoModal.active = false;
        renderModal();
        render();
    }

    let infoModal = { active: false, title: "", body: "" };
    function showInfoModal(title, body) {
        infoModal = { active: true, title, body };
        renderModal();
    }

    // ================= GEOLOCATION =================
    function refreshGeolocation(silent = false) {
        return new Promise((resolve) => {
            if (!navigator.geolocation) {
                state.location.updatedAt = new Date().toLocaleTimeString();
                saveState();
                resolve(state.location);
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    state.location.lat = pos.coords.latitude.toFixed(5);
                    state.location.lng = pos.coords.longitude.toFixed(5);
                    state.location.address = "Live Browser GPS Coordinate Acquired (Verified)";
                    state.location.updatedAt = new Date().toLocaleTimeString();
                    saveState();
                    if (!silent) render();
                    resolve(state.location);
                },
                () => {
                    state.location.updatedAt = new Date().toLocaleTimeString();
                    saveState();
                    if (!silent) render();
                    resolve(state.location);
                },
                { timeout: 1800 }
            );
        });
    }

    // ================= DEVICE SHAKE LISTENER (MOBILE BROWSERS) =================
    let lastShakeCheck = 0;
    window.addEventListener("devicemotion", (e) => {
        if (!state.settings.shakeDetection) return;
        const acc = e.accelerationIncludingGravity;
        if (!acc) return;
        const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
        if (mag > 26 && Date.now() - lastShakeCheck > 5000) {
            lastShakeCheck = Date.now();
            triggerSosFlow("Accelerometer Shake Trigger", false);
        }
    });

    function sleep(ms) {
        return new Promise(r => setTimeout(r, ms));
    }

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    // ================= RENDER ENGINE =================
    function renderNav() {
        const links = [
            { route: "/", icon: "🏠", label: "Home" },
            { route: "/contacts", icon: "👥", label: "Contacts" },
            { route: "/tracking", icon: "📍", label: "Live Tracking" },
            { route: "/alerts", icon: "🚨", label: "Alerts" },
            { route: "/siren", icon: "🔊", label: "Siren" },
            { route: "/nearbypolice", icon: "🚓", label: "Nearby Police" },
            { route: "/voicesos", icon: "🎤", label: "Voice SOS" },
            { route: "/settings", icon: "⚙️", label: "Settings" }
        ];

        return `
        <div class="nav-container">
            <header class="top-row">
                <button type="button" class="navbar-toggler" id="navTogglerBtn" aria-label="Toggle navigation">
                    <span class="toggler-icon"></span>
                </button>
                <a class="navbar-brand" data-route="/">
                    <span class="brand-shield">🛡️</span> RANARAGHINI
                </a>
            </header>

            <div class="nav-scrollable ${navExpanded ? "expanded" : "collapsed"}" id="navDrawer">
                <nav class="nav-list">
                    ${links.map(l => `
                        <button type="button" class="nav-link ${currentRoute === l.route ? "active" : ""}" data-route="${l.route}">
                            <span class="nav-icon">${l.icon}</span>
                            <span class="nav-text">${l.label}</span>
                        </button>
                    `).join("")}

                    <div class="nav-divider"></div>

                    ${state.userEmail ? `
                        <div class="user-profile-badge">
                            <div class="user-avatar">👤</div>
                            <div class="user-info">
                                <span class="user-label">Logged In</span>
                                <span class="user-email">${escapeHtml(state.userEmail)}</span>
                            </div>
                        </div>
                        <div style="padding: 0 6px;">
                            <button type="button" class="logout-btn" id="logoutBtn">🚪 Logout</button>
                        </div>
                    ` : `
                        <button type="button" class="nav-link login-link ${currentRoute === "/login" ? "active" : ""}" data-route="/login">
                            <span class="nav-icon">🔐</span> <span class="nav-text">Login</span>
                        </button>
                        <button type="button" class="nav-link register-link ${currentRoute === "/register" ? "active" : ""}" data-route="/register">
                            <span class="nav-icon">📝</span> <span class="nav-text">Register</span>
                        </button>
                    `}
                </nav>
            </div>
        </div>`;
    }

    function renderHome() {
        const activeCall = callModal.active && callModal.queue[callModal.index];
        const statusBanner = sosCountdownText
            ? `<div class="countdown-badge">⚠️ ${escapeHtml(sosCountdownText)}</div>`
            : activeCall
                ? `<div class="countdown-badge">📞 Dialing Priority ${activeCall.priority}: ${escapeHtml(activeCall.name)} (${escapeHtml(activeCall.phoneNumber)})...</div>`
                : `<div class="sos-hint">Tap to trigger SOS alert to all emergency contacts</div>`;

        return `
        <div class="home-container">
            <header class="hero-section">
                <div class="logo-wrapper">
                    <img src="images/logo.jpg" class="app-logo" alt="Ranaraghini Logo" />
                </div>
                <h1 class="app-title">Ranaraghini</h1>
                <p class="app-subtitle">Women Safety &amp; Emergency Assistance</p>

                <div class="status-chip ${state.userEmail ? "logged-in" : "guest"}">
                    ${state.userEmail ? `
                        <span class="status-dot"></span>
                        <span>Active Protection: <strong>${escapeHtml(state.userEmail)}</strong></span>
                    ` : `
                        <span class="status-dot guest"></span>
                        <span>Guest Mode &bull; <a class="chip-link" data-route="/login">Login</a> or <a class="chip-link" data-route="/register">Register</a></span>
                    `}
                </div>
            </header>

            <section class="sos-section">
                ${statusBanner}
                <div class="sos-wrapper">
                    <button type="button" class="sos-button ${isSendingSos ? "activating" : ""}" id="mainSosBtn" ${isSendingSos ? "disabled" : ""} aria-label="Activate SOS Emergency Alert">
                        <span class="sos-label">SOS</span>
                        <span class="sos-sublabel">EMERGENCY</span>
                    </button>
                    <div class="sos-pulse-ring ring-1"></div>
                    <div class="sos-pulse-ring ring-2"></div>
                </div>
            </section>

            <section class="features-section">
                <h2 class="section-heading">Safety &amp; Defense Features</h2>
                <div class="features-grid">
                    ${featureTile("/contacts", "pink", "👥", "Emergency Contacts", "Manage trusted guardians & call priorities")}
                    ${featureTile("/tracking", "purple", "📍", "Live Tracking", "GPS tracking & reverse geocoded address")}
                    ${featureTile("/siren", "red", "🔊", "Emergency Siren", "High-decibel audible alarm to deter threats")}
                    ${featureTile("/alerts", "orange", "🚨", "Alert History", "Log of sent SOS messages & timestamps")}
                    ${featureTile("/nearbypolice", "blue", "🚓", "Nearby Police", "One-tap GPS search for closest police stations")}
                    ${featureTile("/voicesos", "cyan", "🎤", "Voice SOS", "Hands-free keyword trigger (\"HELP\")")}
                    ${featureTile("/settings", "slate", "⚙️", "Safety Settings", "Preferences, shake detection & auto-dial")}
                </div>
            </section>

            <section class="hotlines-section">
                <h3 class="hotlines-heading">⚡ Direct Emergency Helplines</h3>
                <div class="hotlines-grid">
                    <button type="button" class="hotline-btn" data-dial="112" data-label="National Emergency"><span class="hotline-name">🚨 National Emergency</span><span class="hotline-num">112</span></button>
                    <button type="button" class="hotline-btn" data-dial="1091" data-label="Women Helpline"><span class="hotline-name">🛡️ Women Helpline</span><span class="hotline-num">1091</span></button>
                    <button type="button" class="hotline-btn" data-dial="100" data-label="Police"><span class="hotline-name">🚓 Police</span><span class="hotline-num">100</span></button>
                    <button type="button" class="hotline-btn" data-dial="181" data-label="Women Support"><span class="hotline-name">🌸 Women Support</span><span class="hotline-num">181</span></button>
                </div>
            </section>
        </div>`;
    }

    function featureTile(route, color, icon, title, desc) {
        return `
        <a class="feature-card-link" data-route="${route}">
            <div class="feature-tile">
                <div class="tile-icon-box ${color}"><span>${icon}</span></div>
                <div class="tile-content">
                    <h3>${title}</h3>
                    <p>${desc}</p>
                </div>
                <span class="tile-arrow">&rarr;</span>
            </div>
        </a>`;
    }

    function renderContacts() {
        const sorted = [...state.contacts].sort((a, b) => a.priority - b.priority);
        const editing = editingContactId ? state.contacts.find(c => c.id === editingContactId) : null;

        return `
        <div class="page-container">
            <div class="page-header">
                <div class="header-icon">👥</div>
                <h1 class="page-title">Trusted Emergency Guardians</h1>
                <p class="page-desc">Add up to 5 emergency contacts who will instantly receive your SOS voice broadcast and sequential priority calls during distress.</p>
            </div>

            <div class="form-card">
                <div class="form-title-row">
                    <h3>${editing ? "✏️ Edit Emergency Contact" : "➕ Add New Guardian"}</h3>
                    <span class="count-pill">${state.contacts.length} / 5 Contacts</span>
                </div>

                <form id="contactForm">
                    <div class="form-grid">
                        <div class="input-field">
                            <label>Guardian Name</label>
                            <input type="text" id="cName" placeholder="e.g. Mom, Brother, Sister" value="${escapeHtml(editing?.name || "")}" maxlength="50" />
                        </div>
                        <div class="input-field">
                            <label>Phone Number (10 Digits)</label>
                            <input type="tel" id="cPhone" placeholder="e.g. 9876543210" value="${escapeHtml(editing?.phoneNumber || "")}" maxlength="10" />
                        </div>
                        <div class="input-field">
                            <label>Relationship</label>
                            <input type="text" id="cRelation" placeholder="e.g. Parent, Friend, Colleague" value="${escapeHtml(editing?.relationship || "")}" maxlength="30" />
                        </div>
                        <div class="input-field">
                            <label>Call Priority (1 = First to be called)</label>
                            <input type="number" id="cPriority" min="1" max="5" value="${editing ? editing.priority : Math.min(5, state.contacts.length + 1)}" />
                        </div>
                    </div>

                    ${contactError ? `<div class="error-banner">⚠️ ${escapeHtml(contactError)}</div>` : ""}

                    <div class="form-actions">
                        <button type="submit" class="save-btn-pink">${editing ? "💾 Update Guardian" : "➕ Save Emergency Contact"}</button>
                        ${editing ? `<button type="button" class="cancel-btn" id="cancelEditBtn">Cancel</button>` : ""}
                    </div>
                </form>
            </div>

            <div>
                <h3 class="section-title">Registered Guardians (${sorted.length})</h3>
                ${sorted.length === 0 ? `
                    <div class="empty-state">
                        <span class="empty-icon">🛡️</span>
                        <h4>No Emergency Guardians Registered Yet</h4>
                        <p>Use the form above to add your primary trusted contacts, or tap below to load sample demo contacts.</p>
                        <button type="button" class="seed-btn" id="seedContactsBtn">⚡ Load Demo Contacts (Instant Test)</button>
                    </div>
                ` : `
                    <div class="contacts-grid">
                        ${sorted.map(c => `
                            <div class="contact-card">
                                <div class="card-top">
                                    <div class="avatar-circle">${escapeHtml((c.name[0] || "👤").toUpperCase())}</div>
                                    <div class="contact-main">
                                        <div class="name-priority">
                                            <h4 class="contact-name">${escapeHtml(c.name)}</h4>
                                            <span class="priority-badge">Priority ${c.priority}</span>
                                        </div>
                                        <span class="contact-relation">${escapeHtml(c.relationship)}</span>
                                    </div>
                                </div>
                                <div class="contact-phone-bar">
                                    <span>📞</span>
                                    <span class="phone-digits">${escapeHtml(c.phoneNumber)}</span>
                                </div>
                                <div class="card-buttons">
                                    <button type="button" class="card-btn dial" data-dial="${escapeHtml(c.phoneNumber)}" data-label="${escapeHtml(c.name)}">📞 Call</button>
                                    <button type="button" class="card-btn edit" data-edit="${c.id}">✏️ Edit</button>
                                    <button type="button" class="card-btn delete" data-del="${c.id}">🗑️ Delete</button>
                                </div>
                            </div>
                        `).join("")}
                    </div>
                `}
            </div>

            <div class="text-center mt-4"><a class="back-link" data-route="/">&larr; Back to Home</a></div>
        </div>`;
    }

    function renderTracking() {
        return `
        <div class="page-container narrow">
            <div class="page-header">
                <div class="header-icon">📍</div>
                <h1 class="page-title">Live GPS Location Tracking</h1>
                <p class="page-desc">Real-time satellite positioning and reverse geocoded address used for emergency broadcasts.</p>
            </div>

            <div class="location-card">
                <div class="card-status-bar">
                    <span class="status-indicator locked">
                        <span class="indicator-dot"></span>
                        GPS POSITION ACQUIRED
                    </span>
                    <span class="timestamp-tag">${escapeHtml(state.location.updatedAt)}</span>
                </div>

                <div class="coords-row">
                    <div class="coord-box">
                        <span class="coord-label">LATITUDE</span>
                        <span class="coord-val">${escapeHtml(state.location.lat)}</span>
                    </div>
                    <div class="coord-box">
                        <span class="coord-label">LONGITUDE</span>
                        <span class="coord-val">${escapeHtml(state.location.lng)}</span>
                    </div>
                </div>

                <div class="address-box">
                    <span class="address-label">📌 EXACT REVERSE GEOCODED ADDRESS</span>
                    <p class="address-val">${escapeHtml(state.location.address)}</p>
                </div>

                <div class="action-buttons">
                    <button type="button" class="track-btn" id="refreshGpsBtn">🔄 Refresh Exact Live Location</button>
                    <a class="map-btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(state.location.lat + ',' + state.location.lng)}">
                        🗺️ View Location on Google Maps
                    </a>
                </div>
            </div>

            <div class="text-center mt-4"><a class="back-link" data-route="/">&larr; Back to Home</a></div>
        </div>`;
    }

    function renderAlerts() {
        return `
        <div class="page-container">
            <div class="page-header">
                <div class="header-icon">🚨</div>
                <h1 class="page-title">SOS Broadcast Logs</h1>
                <p class="page-desc">Complete audit trail of all emergency alerts, voice distress captures, and priority calls.</p>
            </div>

            <div class="stats-row">
                <div class="stat-card">
                    <span class="stat-num">${state.alerts.length}</span>
                    <span class="stat-label">Total SOS Dispatches</span>
                </div>
                <div class="stat-card">
                    <span class="stat-num">${state.alerts.length > 0 ? "Active" : "Quiet"}</span>
                    <span class="stat-label">System State</span>
                </div>
            </div>

            <div class="controls-row">
                <button type="button" class="ctrl-btn refresh" id="refreshAlertsBtn">🔄 Refresh Logs</button>
                ${state.alerts.length > 0 ? `<button type="button" class="ctrl-btn clear" id="clearAlertsBtn">🗑️ Clear History</button>` : ""}
            </div>

            ${state.alerts.length === 0 ? `
                <div class="empty-state">
                    <span class="empty-icon">🛡️</span>
                    <h3>No SOS Alerts Recorded</h3>
                    <p>Your safety history is clear. Trigger SOS, Voice SOS, or 3x Power Button to see live broadcast records here.</p>
                    <a class="seed-btn" data-route="/">&larr; Return to Dashboard</a>
                </div>
            ` : `
                <div class="alerts-feed">
                    ${state.alerts.map(a => `
                        <div class="alert-tile">
                            <div class="tile-top">
                                <span class="alert-badge">EMERGENCY SOS</span>
                                <span class="alert-time">${escapeHtml(a.alertTime)}</span>
                            </div>
                            <p class="alert-msg">${escapeHtml(a.message)}</p>
                            <div class="tile-actions">
                                ${a.hasAudio ? `<button type="button" class="play-audio-pill" data-play-alert="${a.id}">▶️ Play Recorded Voice Clip</button>` : ""}
                                <button type="button" class="del-single-btn" data-del-alert="${a.id}">🗑️ Delete</button>
                            </div>
                        </div>
                    `).join("")}
                </div>
            `}

            <div class="text-center mt-4"><a class="back-link" data-route="/">&larr; Back to Home</a></div>
        </div>`;
    }

    function renderSiren() {
        return `
        <div class="center-container">
            <div class="glass-card ${sirenPlaying ? "alarm-active" : ""}">
                <div class="icon-ring-wrapper">
                    <span class="big-center-icon">🔊</span>
                    ${sirenPlaying ? `<div class="ripple-ring r1"></div><div class="ripple-ring r2"></div>` : ""}
                </div>
                <h1 class="card-heading">Emergency Siren</h1>
                <p class="card-subdesc">Triggers a continuous high-volume acoustic alarm to disorient attackers, attract attention, and alert bystanders.</p>

                <div class="status-indicator ${sirenPlaying ? "sounding" : ""}" style="margin-bottom: 26px;">
                    <span class="indicator-dot"></span>
                    <span>${sirenPlaying ? "SIREN SOUNDING LOUD" : "Siren is Standby"}</span>
                </div>

                <div class="action-buttons">
                    ${!sirenPlaying
                        ? `<button type="button" class="siren-btn start" id="sirenStartBtn">🚨 Sound Emergency Siren</button>`
                        : `<button type="button" class="siren-btn stop" id="sirenStopBtn">⏹️ Stop Siren</button>`
                    }
                    <a class="back-link" data-route="/">&larr; Back to Home</a>
                </div>
            </div>
        </div>`;
    }

    function renderNearbyPolice() {
        const mapsUrl = `https://www.google.com/maps/search/police+station/@${state.location.lat},${state.location.lng},14z`;
        return `
        <div class="page-container">
            <div class="page-header">
                <div class="header-icon">🚓</div>
                <h1 class="page-title">Nearby Police Assistance</h1>
                <p class="page-desc">Locate the closest law enforcement stations and connect directly to emergency control rooms.</p>
            </div>

            <div class="police-radar-card">
                <span class="badge-radar">📡 LIVE GPS RADAR</span>
                <h2>Find Nearest Police Stations</h2>
                <p>Opens Google Maps centered on your current coordinates (${escapeHtml(state.location.lat)}, ${escapeHtml(state.location.lng)}) to show nearby police stations, contact numbers, and driving routes.</p>
                <a class="locate-btn" target="_blank" rel="noopener" href="${mapsUrl}">🗺️ Open Map &amp; Find Police Stations</a>
            </div>

            <div class="hotlines-panel">
                <h3 class="panel-title">⚡ Instant Law Enforcement Dials</h3>
                <div class="police-grid">
                    <div class="police-tile">
                        <div>
                            <span class="tile-badge">PRIMARY</span>
                            <h4>Police Control Room</h4>
                            <p>Immediate police response unit</p>
                        </div>
                        <button type="button" class="call-btn" data-dial="100" data-label="Police Control Room">📞 Call 100</button>
                    </div>
                    <div class="police-tile">
                        <div>
                            <span class="tile-badge emergency">ALL-IN-ONE</span>
                            <h4>Emergency Response (ERSS)</h4>
                            <p>Single national emergency number</p>
                        </div>
                        <button type="button" class="call-btn emergency" data-dial="112" data-label="Emergency Response (ERSS)">📞 Call 112</button>
                    </div>
                    <div class="police-tile">
                        <div>
                            <span class="tile-badge women">SPECIAL CELL</span>
                            <h4>Women Police Helpline</h4>
                            <p>Dedicated female officer dispatch</p>
                        </div>
                        <button type="button" class="call-btn women" data-dial="1091" data-label="Women Police Helpline">📞 Call 1091</button>
                    </div>
                    <div class="police-tile">
                        <div>
                            <span class="tile-badge">POWER LINE</span>
                            <h4>Women Power Line</h4>
                            <p>Anti-harassment police assistance</p>
                        </div>
                        <button type="button" class="call-btn" data-dial="1090" data-label="Women Power Line">📞 Call 1090</button>
                    </div>
                </div>
            </div>

            <div class="text-center mt-4"><a class="back-link" data-route="/">&larr; Back to Home</a></div>
        </div>`;
    }

    function renderVoiceSos() {
        return `
        <div class="center-container">
            <div class="glass-card">
                <div class="icon-ring-wrapper">
                    <span class="big-center-icon">🎤</span>
                    ${voiceListening ? `<div class="ripple-ring cyan r1"></div><div class="ripple-ring cyan r2"></div>` : ""}
                </div>
                <h1 class="card-heading">Hands-Free Voice SOS</h1>
                <p class="card-subdesc">
                    Monitors audio for critical distress keywords (<strong>"HELP"</strong>, <strong>"BACHAO"</strong>) or device power button 3x press to record a live voice message and sequentially call family contacts by priority.
                </p>

                <div class="status-panel ${voiceListening ? "monitoring" : ""}">
                    <span class="status-tag">STATUS</span>
                    <div class="status-main">${escapeHtml(voiceStatus)}</div>
                    ${voiceListening ? `
                        <div class="audio-bars">
                            <span class="bar b1"></span><span class="bar b2"></span><span class="bar b3"></span><span class="bar b4"></span><span class="bar b5"></span>
                        </div>
                    ` : ""}
                </div>

                <div class="action-buttons">
                    ${!voiceListening ? `
                        <button type="button" class="voice-btn start" id="voiceStartBtn">🎙️ Start Voice Monitor</button>
                    ` : `
                        <button type="button" class="voice-btn test" id="voiceSimulateBtn">🗣️ Simulate Saying "HELP!"</button>
                        <button type="button" class="voice-btn stop" id="voiceStopBtn">⏹️ Stop Voice Monitor</button>
                    `}
                    <button type="button" class="voice-btn power" id="voicePowerBtn">🔘 Simulate 3x Power Button Voice SOS</button>
                    <a class="back-link" data-route="/">&larr; Back to Home</a>
                </div>
            </div>
        </div>`;
    }

    function renderSettings() {
        const s = state.settings;
        return `
        <div class="page-container narrow">
            <div class="page-header">
                <div class="header-icon">⚙️</div>
                <h1 class="page-title">Safety System Settings</h1>
                <p class="page-desc">Customize distress triggers, automated emergency calling, sensor monitoring, and display options.</p>
            </div>

            ${settingsToast ? `<div class="saved-banner">✅ Safety preferences saved and updated successfully!</div>` : ""}

            <div class="settings-card">
                ${settingSwitch("setLiveLocation", "Live GPS Location Sharing", "Attach real-time satellite coordinates and reverse address in emergency SMS broadcasts.", s.liveLocation)}
                ${settingSwitch("setAutoCall", "Automated Priority Calling Chain", "Initiate sequential telephone calls to Priority 1, 2, 3 guardians upon SOS trigger.", s.autoCall)}
                ${settingSwitch("setShake", "Accelerometer Shake Detection", "Rapidly shake your device 3 times to trigger immediate emergency broadcast.", s.shakeDetection)}
                ${settingSwitch("setVoiceSos", "Distress Keyword & Voice Capture SOS", "Automatically record 8-second live voice clip and dispatch link to family contacts.", s.voiceSos)}
                ${settingSwitch("setDarkMode", "Cyber Dark High-Contrast Theme", "Optimized battery-saving OLED dark palette with glowing emergency elements.", s.darkMode)}

                <button type="button" class="save-btn-purple" id="saveSettingsBtn">💾 Save Safety Settings</button>
            </div>

            <div class="text-center mt-4"><a class="back-link" data-route="/">&larr; Back to Home</a></div>
        </div>`;
    }

    function settingSwitch(id, title, desc, checked) {
        return `
        <div class="setting-row">
            <div class="setting-info">
                <span class="setting-title">${title}</span>
                <span class="setting-desc">${desc}</span>
            </div>
            <label class="switch">
                <input type="checkbox" id="${id}" ${checked ? "checked" : ""} />
                <span class="slider"></span>
            </label>
        </div>`;
    }

    function renderLogin() {
        return `
        <div class="center-container">
            <div class="auth-card">
                <div class="auth-header">
                    <img src="images/logo.jpg" class="auth-logo" alt="Ranaraghini Logo" />
                    <h1>Welcome Back</h1>
                    <p>Securely log in to manage your guardians and sync your safety preferences.</p>
                </div>

                ${authFeedback.message ? `<div class="error-banner" style="${authFeedback.isError ? "" : "background:rgba(34,197,94,0.15);border-color:rgba(34,197,94,0.3);color:#86efac;"}">${authFeedback.isError ? "⚠️" : "✅"} ${escapeHtml(authFeedback.message)}</div>` : ""}

                <form id="loginForm">
                    <div class="input-box">
                        <label>Email Address</label>
                        <input type="email" id="loginEmail" class="auth-input" placeholder="Enter your email" required />
                    </div>
                    <div class="input-box">
                        <label>Password</label>
                        <input type="password" id="loginPassword" class="auth-input" placeholder="Enter your password" required />
                    </div>
                    <button type="submit" class="auth-btn">🔐 Login to Account</button>
                </form>

                <div class="demo-section">
                    <span class="or-divider">OR</span>
                    <button type="button" class="demo-login-btn" id="quickDemoLoginBtn">⚡ Quick Demo Login (Instant Access)</button>
                </div>

                <div class="bottom-link">
                    Don't have an account yet? <a class="highlight-pink" data-route="/register">Create Account</a>
                </div>
                <div class="text-center"><a class="back-link" data-route="/">&larr; Return to Dashboard</a></div>
            </div>
        </div>`;
    }

    function renderRegister() {
        return `
        <div class="center-container">
            <div class="auth-card">
                <div class="auth-header">
                    <img src="images/logo.jpg" class="auth-logo" alt="Ranaraghini Logo" />
                    <h1>Create Account</h1>
                    <p>Join the Ranaraghini safety network to safeguard your emergency contacts.</p>
                </div>

                ${authFeedback.message ? `<div class="error-banner" style="${authFeedback.isError ? "" : "background:rgba(34,197,94,0.15);border-color:rgba(34,197,94,0.3);color:#86efac;"}">${authFeedback.isError ? "⚠️" : "✅"} ${escapeHtml(authFeedback.message)}</div>` : ""}

                <form id="registerForm">
                    <div class="input-box">
                        <label>Full Name</label>
                        <input type="text" id="regName" class="auth-input" placeholder="e.g. Priya Sharma" required />
                    </div>
                    <div class="input-box">
                        <label>Email Address</label>
                        <input type="email" id="regEmail" class="auth-input" placeholder="e.g. priya@example.com" required />
                    </div>
                    <div class="input-box">
                        <label>Password</label>
                        <input type="password" id="regPassword" class="auth-input" placeholder="Minimum 6 characters" minlength="6" required />
                    </div>
                    <div class="input-box">
                        <label>Confirm Password</label>
                        <input type="password" id="regConfirm" class="auth-input" placeholder="Repeat password" minlength="6" required />
                    </div>
                    <button type="submit" class="auth-btn pink">📝 Complete Registration</button>
                </form>

                <div class="bottom-link">
                    Already have an account? <a class="highlight-blue" data-route="/login">Sign In</a>
                </div>
                <div class="text-center"><a class="back-link" data-route="/">&larr; Return to Dashboard</a></div>
            </div>
        </div>`;
    }

    function renderModal() {
        const root = document.getElementById("modalRoot");
        if (!root) return;

        if (callModal.active) {
            const current = callModal.queue[callModal.index];
            const hasNext = callModal.index + 1 < callModal.queue.length;

            root.innerHTML = `
            <div class="modal-backdrop">
                <div class="modal-card calling">
                    <div class="call-avatar">📞</div>
                    <div style="font-size:11px;font-weight:800;letter-spacing:1px;color:#86efac;margin-bottom:6px;">
                        ${callModal.singleNumber ? "DIRECT EMERGENCY DIAL" : `PRIORITY CALL SEQUENCE (${callModal.index + 1} OF ${callModal.queue.length})`}
                    </div>
                    <h2 style="margin:0 0 4px 0;font-size:22px;color:#fff;">Calling ${escapeHtml(current.name)}</h2>
                    <div style="font-size:16px;font-weight:700;color:#38bdf8;margin-bottom:10px;">
                        Priority ${current.priority} &bull; ${escapeHtml(current.phoneNumber)}
                    </div>

                    ${callModal.queue.length > 1 ? `
                        <div class="priority-queue-list">
                            ${callModal.queue.map((c, idx) => `
                                <div class="queue-item ${idx === callModal.index ? "active" : idx < callModal.index ? "done" : ""}">
                                    <span><strong>P${c.priority}</strong> &bull; ${escapeHtml(c.name)} (${escapeHtml(c.phoneNumber)})</span>
                                    <span>${idx === callModal.index ? "📞 Calling..." : idx < callModal.index ? "Tried" : "Queued"}</span>
                                </div>
                            `).join("")}
                        </div>
                    ` : ""}

                    ${callModal.smsText ? `
                        <div style="font-size:11px;font-weight:700;color:#c084fc;text-align:left;margin-top:10px;">
                            DISPATCHED VOICE + GPS SMS TO ALL GUARDIANS:
                        </div>
                        <div class="sms-preview-box">${escapeHtml(callModal.smsText)}</div>
                    ` : ""}

                    ${callModal.audioUrl ? `
                        <div style="margin:10px 0;">
                            <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">🎙️ ${escapeHtml(callModal.audioLabel)} Ready:</div>
                            <audio controls src="${callModal.audioUrl}" style="width:100%;height:36px;"></audio>
                        </div>
                    ` : ""}

                    <div class="modal-btn-row">
                        ${hasNext ? `<button type="button" class="modal-btn next" id="nextPriorityBtn">⏭️ No Answer — Call Priority ${callModal.queue[callModal.index + 1].priority}</button>` : ""}
                        <button type="button" class="modal-btn danger" id="endCallSequenceBtn">📵 End Call Sequence</button>
                    </div>
                </div>
            </div>`;

            document.getElementById("nextPriorityBtn")?.addEventListener("click", advancePriorityCall);
            document.getElementById("endCallSequenceBtn")?.addEventListener("click", closeModal);
            return;
        }

        if (infoModal.active) {
            root.innerHTML = `
            <div class="modal-backdrop">
                <div class="modal-card">
                    <h2 style="margin:0 0 10px 0;font-size:20px;color:#fff;">${escapeHtml(infoModal.title)}</h2>
                    <p style="color:#cbd5e1;font-size:14px;line-height:1.5;margin:0 0 18px 0;">${escapeHtml(infoModal.body)}</p>
                    <button type="button" class="modal-btn primary" id="closeInfoModalBtn">OK</button>
                </div>
            </div>`;
            document.getElementById("closeInfoModalBtn")?.addEventListener("click", closeModal);
            return;
        }

        root.innerHTML = "";
    }

    function render() {
        document.body.classList.toggle("mobile-sim", isMobileSim);
        document.getElementById("btnLaptopView")?.classList.toggle("active", !isMobileSim);
        document.getElementById("btnMobileView")?.classList.toggle("active", isMobileSim);

        const sidebar = document.getElementById("sidebarMount");
        const view = document.getElementById("viewMount");
        if (!sidebar || !view) return;

        sidebar.innerHTML = renderNav();

        switch (currentRoute) {
            case "/contacts": view.innerHTML = renderContacts(); break;
            case "/tracking": view.innerHTML = renderTracking(); break;
            case "/alerts": view.innerHTML = renderAlerts(); break;
            case "/siren": view.innerHTML = renderSiren(); break;
            case "/nearbypolice": view.innerHTML = renderNearbyPolice(); break;
            case "/voicesos": view.innerHTML = renderVoiceSos(); break;
            case "/settings": view.innerHTML = renderSettings(); break;
            case "/login": view.innerHTML = renderLogin(); break;
            case "/register": view.innerHTML = renderRegister(); break;
            default: view.innerHTML = renderHome(); break;
        }

        bindEvents();
        renderModal();
    }

    function bindEvents() {
        document.getElementById("navTogglerBtn")?.addEventListener("click", (e) => {
            e.stopPropagation();
            navExpanded = !navExpanded;
            render();
        });

        document.querySelectorAll("[data-route]").forEach(el => {
            el.addEventListener("click", (e) => {
                e.preventDefault();
                navigate(el.getAttribute("data-route"));
            });
        });

        document.getElementById("logoutBtn")?.addEventListener("click", () => {
            state.userEmail = null;
            saveState();
            navigate("/login");
        });

        document.getElementById("mainSosBtn")?.addEventListener("click", () => triggerSosFlow("Main SOS Button", true));

        document.querySelectorAll("[data-dial]").forEach(btn => {
            btn.addEventListener("click", () => {
                startSingleCallModal(btn.getAttribute("data-label"), btn.getAttribute("data-dial"));
            });
        });

        // Contacts
        document.getElementById("contactForm")?.addEventListener("submit", (e) => {
            e.preventDefault();
            const name = document.getElementById("cName").value.trim();
            const phone = document.getElementById("cPhone").value.trim();
            const rel = document.getElementById("cRelation").value.trim();
            const prio = Math.max(1, Math.min(5, parseInt(document.getElementById("cPriority").value, 10) || 1));

            if (!name || !phone || !rel) {
                contactError = "All guardian fields are required.";
                render();
                return;
            }
            if (!/^\d{10}$/.test(phone)) {
                contactError = "Phone number must be exactly 10 digits.";
                render();
                return;
            }
            if (!editingContactId && state.contacts.length >= 5) {
                contactError = "Maximum 5 emergency contacts allowed.";
                render();
                return;
            }

            contactError = "";
            if (editingContactId) {
                const idx = state.contacts.findIndex(c => c.id === editingContactId);
                if (idx >= 0) state.contacts[idx] = { id: editingContactId, name, phoneNumber: phone, relationship: rel, priority: prio };
                editingContactId = null;
            } else {
                state.contacts.push({ id: Date.now(), name, phoneNumber: phone, relationship: rel, priority: prio });
            }
            saveState();
            render();
        });

        document.getElementById("cancelEditBtn")?.addEventListener("click", () => {
            editingContactId = null;
            contactError = "";
            render();
        });

        document.getElementById("seedContactsBtn")?.addEventListener("click", () => {
            state.contacts = structuredClone(DEFAULT_STATE.contacts);
            saveState();
            render();
        });

        document.querySelectorAll("[data-edit]").forEach(btn => {
            btn.addEventListener("click", () => {
                editingContactId = Number(btn.getAttribute("data-edit"));
                contactError = "";
                render();
            });
        });

        document.querySelectorAll("[data-del]").forEach(btn => {
            btn.addEventListener("click", () => {
                const id = Number(btn.getAttribute("data-del"));
                state.contacts = state.contacts.filter(c => c.id !== id);
                if (editingContactId === id) editingContactId = null;
                saveState();
                render();
            });
        });

        // Tracking
        document.getElementById("refreshGpsBtn")?.addEventListener("click", () => refreshGeolocation(false));

        // Alerts
        document.getElementById("refreshAlertsBtn")?.addEventListener("click", render);
        document.getElementById("clearAlertsBtn")?.addEventListener("click", () => {
            state.alerts = [];
            saveState();
            render();
        });
        document.querySelectorAll("[data-del-alert]").forEach(btn => {
            btn.addEventListener("click", () => {
                const id = Number(btn.getAttribute("data-del-alert"));
                state.alerts = state.alerts.filter(a => a.id !== id);
                saveState();
                render();
            });
        });
        document.querySelectorAll("[data-play-alert]").forEach(btn => {
            btn.addEventListener("click", () => {
                const id = Number(btn.getAttribute("data-play-alert"));
                const url = recordedAudioBlobs[id] || createDemoDistressWavUrl();
                recordedAudioBlobs[id] = url;
                const audio = new Audio(url);
                audio.play().catch(() => { });
            });
        });

        // Siren
        document.getElementById("sirenStartBtn")?.addEventListener("click", () => toggleSiren(false));
        document.getElementById("sirenStopBtn")?.addEventListener("click", () => toggleSiren(true));

        // Voice SOS
        document.getElementById("voiceStartBtn")?.addEventListener("click", () => {
            voiceListening = true;
            voiceStatus = "🎧 Actively listening for 'HELP', 'SAVE ME', 'BACHAO'...";
            render();
        });
        document.getElementById("voiceStopBtn")?.addEventListener("click", () => {
            voiceListening = false;
            voiceStatus = "Voice detector stopped.";
            render();
        });
        document.getElementById("voiceSimulateBtn")?.addEventListener("click", async () => {
            voiceStatus = "🗣️ DETECTED: 'HELP' (Confidence 98%)";
            render();
            await sleep(700);
            voiceStatus = "🚨 RECORDING VOICE & DISPATCHING PRIORITY SOS...";
            render();
            await triggerSosFlow("Voice Distress Phrase 'HELP'", false);
            voiceStatus = "✅ Voice distress clip sent & priority calls initiated.";
            render();
        });
        document.getElementById("voicePowerBtn")?.addEventListener("click", () => {
            triggerSosFlow("3x Power Button Hardware Trigger", false);
        });

        // Settings
        document.getElementById("saveSettingsBtn")?.addEventListener("click", async () => {
            state.settings.liveLocation = !!document.getElementById("setLiveLocation")?.checked;
            state.settings.autoCall = !!document.getElementById("setAutoCall")?.checked;
            state.settings.shakeDetection = !!document.getElementById("setShake")?.checked;
            state.settings.voiceSos = !!document.getElementById("setVoiceSos")?.checked;
            state.settings.darkMode = !!document.getElementById("setDarkMode")?.checked;
            saveState();
            settingsToast = true;
            render();
            setTimeout(() => { settingsToast = false; render(); }, 3000);
        });

        // Auth
        document.getElementById("loginForm")?.addEventListener("submit", (e) => {
            e.preventDefault();
            const email = document.getElementById("loginEmail").value.trim().toLowerCase();
            const password = document.getElementById("loginPassword").value;
            const user = state.users.find(u => u.email.toLowerCase() === email);
            if (!user) {
                authFeedback = { message: "Account not found. Please register or use Quick Demo Login.", isError: true };
                render();
                return;
            }
            if (user.password !== password) {
                authFeedback = { message: "Incorrect password. Please verify and try again.", isError: true };
                render();
                return;
            }
            state.userEmail = user.email;
            saveState();
            navigate("/");
        });

        document.getElementById("quickDemoLoginBtn")?.addEventListener("click", () => {
            state.userEmail = "priya@ranaraghini.app";
            saveState();
            navigate("/");
        });

        document.getElementById("registerForm")?.addEventListener("submit", (e) => {
            e.preventDefault();
            const fullName = document.getElementById("regName").value.trim();
            const email = document.getElementById("regEmail").value.trim().toLowerCase();
            const password = document.getElementById("regPassword").value;
            const confirm = document.getElementById("regConfirm").value;

            if (password !== confirm) {
                authFeedback = { message: "Passwords do not match.", isError: true };
                render();
                return;
            }
            if (state.users.some(u => u.email.toLowerCase() === email)) {
                authFeedback = { message: "This email is already registered. Please login instead.", isError: true };
                render();
                return;
            }

            state.users.push({ fullName, email, password });
            state.userEmail = email;
            saveState();
            navigate("/");
        });
    }

    // ================= TOP DEMO TOOLBAR BINDINGS =================
    document.getElementById("btnLaptopView")?.addEventListener("click", () => {
        isMobileSim = false;
        navExpanded = false;
        render();
    });

    document.getElementById("btnMobileView")?.addEventListener("click", () => {
        isMobileSim = true;
        navExpanded = false;
        render();
    });

    document.getElementById("btnDemoPowerSos")?.addEventListener("click", () => {
        triggerSosFlow("3x Power Button Hardware Trigger", false);
    });

    // Initial render + passive clock update in simulated phone notch
    function updateNotchClock() {
        const el = document.getElementById("notchClock");
        if (el) {
            const now = new Date();
            el.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        }
    }
    setInterval(updateNotchClock, 15000);
    updateNotchClock();
    render();
})();
