/**
 * SkillBridge — Stage 3: Technical & Managerial Voice Interview UI
 * Uses decoupled browser pipeline (Web Speech STT + Gemini Flash Text + speechSynthesis TTS)
 * with optional local-only camera self-view and text-mode fallback.
 */

(function () {
  const S = {
    IDLE: 'IDLE',
    INTERVIEWER_SPEAKING: 'INTERVIEWER_SPEAKING',
    LISTENING: 'LISTENING',
    PROCESSING: 'PROCESSING',
    CLOSING: 'CLOSING',
    ENDED: 'ENDED'
  };

  let state = {
    sb: null,
    journeyData: null,
    onBackToJourney: null,
    // Pre-check state
    machineState: S.IDLE,
    micTested: false,
    micTestLevel: 0,
    micTesting: false,
    micTestCapture: null,
    voices: [],
    selectedVoiceURI: '',
    hasCamera: false,
    useCamera: false,
    cameraActive: false,
    cameraError: '',
    consentChecked: false,
    textOnlyMode: false,
    errorMsg: '',
    // Session & Config
    sessionId: null,
    textModel: '',
    closingTimeSeconds: 660,
    hardStopSeconds: 750,
    browserConfig: {
      ttsRate: 0.95,
      sttLang: 'en-IN',
      silenceCountdownSeconds: 4,
      minWordsToSubmit: 3,
      noSpeechPromptSeconds: 10,
      noSpeechRepeatSeconds: 25,
      sttRestartDelayMs: 300
    },
    debugInterview: false,
    debugEvents: [],
    lastLlmLatencyMs: null,
    consecutiveTurnFailures: 0,
    lastFailedTurn: null,
    connectionErrorInfo: null,
    startedAtMs: 0,
    elapsedInterval: null,
    // Turn & Speech state
    recognizer: null,
    liveCandidateText: '',
    interimCandidateText: '',
    lastInterviewerText: '',
    captions: [],
    showCaptions: true,
    isMuted: false,
    confirmEndOpen: false,
    // Silence & no-speech timers
    silenceRemaining: null,
    silenceTimer: null,
    lastSpeechActivityMs: 0,
    noSpeechTimer: null,
    prompted10s: false,
    prompted25s: false,
    noVoicesWarned: false
  };

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getContainer() {
    return document.getElementById('pl-interview-root');
  }

  async function getAccessToken() {
    if (!state.sb) return '';
    const { data } = await state.sb.auth.getSession();
    return data?.session?.access_token || '';
  }

  function formatMmSs(totalSecs) {
    const s = Math.max(0, Math.floor(totalSecs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function logDebug(name, detail = '') {
    if (!state.debugInterview) return;
    const ts = new Date().toLocaleTimeString();
    state.debugEvents.push(`[${ts}] ${name}${detail ? ': ' + detail : ''}`);
    if (state.debugEvents.length > 40) state.debugEvents.shift();
    const el = document.getElementById('iv-debug-events');
    if (el) {
      el.innerHTML = state.debugEvents.map(line => `<div>${escapeHtml(line)}</div>`).join('');
      el.scrollTop = el.scrollHeight;
    }
  }

  function clearTurnTimers() {
    if (state.silenceTimer) {
      clearInterval(state.silenceTimer);
      state.silenceTimer = null;
    }
    if (state.noSpeechTimer) {
      clearInterval(state.noSpeechTimer);
      state.noSpeechTimer = null;
    }
    state.silenceRemaining = null;
    updateCountdownUi();
  }

  async function stopMicTest() {
    state.micTesting = false;
    if (state.micTestCapture) {
      await state.micTestCapture.stop();
      state.micTestCapture = null;
    }
  }

  function cleanupAllResources() {
    clearTurnTimers();
    if (state.elapsedInterval) {
      clearInterval(state.elapsedInterval);
      state.elapsedInterval = null;
    }
    window.BrowserVoiceProvider?.cancelSpeech();
    if (state.recognizer) {
      state.recognizer.stop();
      state.recognizer = null;
    }
    const camEl = document.getElementById('iv-self-video') || document.getElementById('iv-precheck-video');
    window.InterviewCamera?.stopCamera(camEl);
    state.cameraActive = false;

    window.removeEventListener('beforeunload', handlePageAbort);
    window.removeEventListener('pagehide', handlePageAbort);
    document.removeEventListener('visibilitychange', handleVisibilityAbort);
  }

  function sendAbortBeacon() {
    if (!state.sessionId || state.machineState === S.ENDED || state.machineState === S.IDLE) return;
    const elapsed = Math.round((Date.now() - state.startedAtMs) / 1000);
    state.sb?.auth.getSession().then(({ data }) => {
      const token = data?.session?.access_token;
      if (!token) return;
      fetch('/api/interview/end', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ sessionId: state.sessionId, endReason: 'user_ended', durationSeconds: elapsed })
      }).catch(() => {});
    });
  }

  function handlePageAbort() {
    sendAbortBeacon();
    cleanupAllResources();
  }

  function handleVisibilityAbort() {
    if (document.visibilityState === 'hidden' && state.sessionId && state.machineState !== S.ENDED && state.machineState !== S.IDLE) {
      endInterview('user_ended', 'Interview ended because the tab was switched or hidden.');
    }
  }

  // ── 1. Pre-check Screen ─────────────────────────────────────
  async function initPrecheckResources() {
    const vp = window.BrowserVoiceProvider;
    const cam = window.InterviewCamera;

    if (vp) {
      state.voices = await vp.loadVoices();
      if (!state.selectedVoiceURI && state.voices.length > 0) {
        state.selectedVoiceURI = state.voices[0].voiceURI;
      }
      const support = vp.checkSupport();
      if (!support.fullVoiceSupported) {
        state.textOnlyMode = true;
      }
    }

    if (cam) {
      state.hasCamera = await cam.hasCameraDevice();
      state.useCamera = state.hasCamera;
    }

    renderPrecheck();

    if (state.useCamera && state.hasCamera) {
      startPrecheckCamera();
    }
  }

  async function startPrecheckCamera() {
    const videoEl = document.getElementById('iv-precheck-video');
    if (!videoEl || !window.InterviewCamera) return;
    try {
      state.cameraError = '';
      await window.InterviewCamera.startCamera(videoEl);
      state.cameraActive = true;
    } catch (err) {
      state.cameraActive = false;
      state.useCamera = false;
      state.cameraError = err.message || 'Camera unavailable.';
      renderPrecheck();
    }
  }

  function renderPrecheck() {
    state.machineState = S.IDLE;
    const root = getContainer();
    if (!root) return;

    const support = window.BrowserVoiceProvider
      ? window.BrowserVoiceProvider.checkSupport()
      : { hasStt: false, hasTts: false, fullVoiceSupported: false };

    const voiceOptionsHtml = state.voices.length > 0
      ? state.voices.map(v => `<option value="${escapeHtml(v.voiceURI)}" ${v.voiceURI === state.selectedVoiceURI ? 'selected' : ''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`).join('')
      : '<option value="">No browser voices found (captions-only mode)</option>';

    const canStart = state.consentChecked && (state.textOnlyMode || !support.hasStt || state.micTested);

    root.innerHTML = `
      <article class="sb-card">
        <span class="sb-pill sb-pill-peach">Stage 3 · Technical &amp; Managerial Practice</span>
        <h2 class="sb-card-title" style="margin-top: 10px;">Practice Interview Setup</h2>
        <p class="sb-card-subtitle">Free browser voice mode (Chrome / Edge desktop) with optional local-only camera self-view.</p>

        <ul class="pl-bullet-list" style="margin-top: 12px;">
          <li>Duration: about <strong>11–12 minutes</strong> (auto-wraps up cleanly).</li>
          <li>Find a quiet place. <strong>Use headphones for the best experience.</strong></li>
          <li>You can mute, type your answer anytime, or end the interview whenever you wish.</li>
        </ul>

        ${!support.fullVoiceSupported ? `
          <div class="pl-error-banner" role="alert" style="margin-top: 14px;">
            Live speech recognition or voice synthesis is not fully supported in this browser. Please use desktop <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong> for voice, or continue below in <strong>Text-answer mode</strong>.
          </div>
        ` : ''}

        <!-- Voice Selection & Test -->
        <div class="iv-precheck-grid">
          <div class="iv-mic-test-box">
            <strong>Interviewer voice</strong>
            <p class="sb-card-subtitle" style="margin: 2px 0 8px;">Choose a voice and click "Test voice" to enable audio playback.</p>
            <div class="ts-btn-row">
              <select id="iv-voice-select" class="stm-status-select" style="flex: 1; min-width: 180px;">${voiceOptionsHtml}</select>
              <button type="button" class="nt-nav-btn" id="iv-test-voice-btn">🔊 Test voice</button>
            </div>
          </div>

          <!-- Mic Test -->
          <div class="iv-mic-test-box">
            <div class="iv-mic-test-head">
              <div>
                <strong>Microphone check</strong>
                <p class="sb-card-subtitle" style="margin: 2px 0 0;">
                  ${state.micTested
                    ? 'Microphone ready! Live input detected.'
                    : state.micTesting
                      ? 'Speak a few words to check your mic...'
                      : 'Test your mic or switch to text-answer mode.'}
                </p>
              </div>
              <button type="button" class="nt-nav-btn" id="iv-test-mic-btn" ${!support.hasStt ? 'disabled' : ''}>
                ${state.micTesting ? 'Stop mic test' : (state.micTested ? 'Re-test mic' : 'Test microphone')}
              </button>
            </div>
            <div class="iv-level-bar-bg">
              <div id="iv-level-bar-fill" class="iv-level-bar-fill" style="width: ${Math.round(state.micTestLevel * 100)}%;"></div>
            </div>
          </div>
        </div>

        <!-- Optional Local Camera Self-View -->
        <div class="iv-mic-test-box" style="margin-top: 14px;">
          <div class="iv-camera-precheck-row">
            <div class="iv-camera-preview-box">
              ${state.useCamera
                ? `<video id="iv-precheck-video" class="iv-mirrored-video" autoplay muted playsinline></video>
                   <span class="iv-cam-badge">Camera on - not recorded</span>`
                : `<div class="iv-cam-off-placeholder">Camera off</div>`}
            </div>
            <div style="flex: 1; min-width: 220px;">
              <strong>Optional camera self-view (stays in your browser)</strong>
              <p class="sb-card-subtitle" style="margin: 4px 0 8px;">
                Tips: face clearly visible, light in front of you, laptop at eye level, quiet background. Video is never recorded, stored, or scored.
              </p>
              <div class="ts-btn-row">
                <button type="button" class="nt-nav-btn ${state.useCamera ? 'iv-btn-selected' : ''}" id="iv-use-cam-btn">Use camera</button>
                <button type="button" class="nt-nav-btn ${!state.useCamera ? 'iv-btn-selected' : ''}" id="iv-no-cam-btn">Continue without camera</button>
              </div>
              ${state.cameraError ? `<p class="sb-card-subtitle" style="color: #B84232; margin-top: 6px;">${escapeHtml(state.cameraError)}</p>` : ''}
            </div>
          </div>
        </div>

        <label class="pl-consent-row">
          <input type="checkbox" id="iv-consent-checkbox" ${state.consentChecked ? 'checked' : ''}>
          <span>My voice is processed by my browser's speech recognition service (in Chrome this may send audio to Google). The text of my answers is sent to Google's Gemini service to run the interview. SkillBridge stores only the text transcript, not audio or video. My camera video stays in my browser and is not recorded. I can delete my interview data anytime.</span>
        </label>

        ${state.errorMsg ? `<div class="pl-error-banner" role="alert">${escapeHtml(state.errorMsg)}</div>` : ''}

        <div class="ts-btn-row" style="margin-top: 18px;">
          <button type="button" class="sb-btn" id="iv-start-btn" ${!canStart ? 'disabled' : ''}>
            Start interview →
          </button>
          <button type="button" class="nt-nav-btn" id="iv-delete-data-btn" style="color: #B84232;">
            Delete my interview data
          </button>
        </div>

        <div class="pl-practice-disclaimer">
          SkillBridge practice simulation, not TCS's own interview panel.
        </div>
      </article>
    `;

    document.getElementById('iv-voice-select')?.addEventListener('change', (e) => {
      state.selectedVoiceURI = e.target.value || '';
    });

    document.getElementById('iv-test-voice-btn')?.addEventListener('click', () => {
      window.BrowserVoiceProvider?.cancelSpeech();
      window.BrowserVoiceProvider?.speakSentences(
        'Hello, welcome to your TCS Ninja practice interview on SkillBridge.',
        { voiceURI: state.selectedVoiceURI, rate: state.browserConfig.ttsRate }
      );
    });

    document.getElementById('iv-test-mic-btn')?.addEventListener('click', toggleMicTest);

    document.getElementById('iv-use-cam-btn')?.addEventListener('click', () => {
      state.useCamera = true;
      renderPrecheck();
      startPrecheckCamera();
    });

    document.getElementById('iv-no-cam-btn')?.addEventListener('click', () => {
      state.useCamera = false;
      const v = document.getElementById('iv-precheck-video');
      window.InterviewCamera?.stopCamera(v);
      state.cameraActive = false;
      renderPrecheck();
    });

    document.getElementById('iv-consent-checkbox')?.addEventListener('change', (e) => {
      state.consentChecked = Boolean(e.target.checked);
      const startBtn = document.getElementById('iv-start-btn');
      if (startBtn) {
        startBtn.disabled = !(state.consentChecked && (state.textOnlyMode || !support.hasStt || state.micTested));
      }
    });

    document.getElementById('iv-start-btn')?.addEventListener('click', startInterviewSession);
    document.getElementById('iv-delete-data-btn')?.addEventListener('click', handleDeleteInterviewData);
  }

  async function toggleMicTest() {
    if (state.micTesting) {
      await stopMicTest();
      renderPrecheck();
      return;
    }

    state.errorMsg = '';
    try {
      state.micTesting = true;
      renderPrecheck();
      state.micTestCapture = await window.InterviewAudio.createAudioCapture({
        onLevel: (lvl) => {
          state.micTestLevel = lvl;
          const bar = document.getElementById('iv-level-bar-fill');
          if (bar) bar.style.width = `${Math.min(100, Math.round(lvl * 100))}%`;
        }
      });
      state.micTested = true;
      renderPrecheck();
      if (state.useCamera) startPrecheckCamera();
    } catch (err) {
      await stopMicTest();
      state.micTested = false;
      state.errorMsg = err.message || 'Microphone test failed.';
      renderPrecheck();
    }
  }

  // ── 2. Start Interview Session ──────────────────────────────
  async function startInterviewSession() {
    await stopMicTest();
    const preVideo = document.getElementById('iv-precheck-video');
    window.InterviewCamera?.stopCamera(preVideo);

    state.errorMsg = '';
    const root = getContainer();
    if (root) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-skeleton sb-skel-title"></div>
          <div class="sb-skeleton sb-skel-box" style="height: 200px; margin-top: 14px;"></div>
          <p class="sb-greeting-sub" style="margin-top: 12px;">Starting your practice interview...</p>
        </article>
      `;
    }

    try {
      const token = await getAccessToken();
      const res = await fetch('/api/interview/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ companySlug: 'tcs', track: 'ninja' })
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Could not start interview.');
      }

      state.sessionId = payload.session.id;
      state.textModel = payload.text_model || '';
      state.closingTimeSeconds = Number(payload.closing_time_seconds || 660);
      state.hardStopSeconds = Number(payload.hard_stop_seconds || 750);
      if (payload.browser_config) {
        state.browserConfig = { ...state.browserConfig, ...payload.browser_config };
      }
      state.debugInterview = Boolean(payload.debug_interview);
      state.debugEvents = [];
      state.lastLlmLatencyMs = null;
      state.consecutiveTurnFailures = 0;
      state.lastFailedTurn = null;
      state.connectionErrorInfo = null;
      state.startedAtMs = Date.now();
      state.captions = [];
      state.liveCandidateText = '';
      state.interimCandidateText = '';
      state.confirmEndOpen = false;
      state.isMuted = false;
      state.noVoicesWarned = state.voices.length === 0;

      // Setup SpeechRecognition (started ONLY in LISTENING state)
      state.recognizer = window.BrowserVoiceProvider.createSpeechRecognizer({
        lang: state.browserConfig.sttLang || 'en-IN',
        onTranscript: ({ finalText, interimText }) => {
          state.liveCandidateText = finalText;
          state.interimCandidateText = interimText;
          updateCaptionsAndBufferUi();
        },
        onSpeechActivity: () => {
          state.lastSpeechActivityMs = Date.now();
          state.prompted10s = false;
          state.prompted25s = false;
          resetSilenceCountdown();
        },
        onDebugEvent: (name, detail) => logDebug(name, detail),
        onFatalError: (msg) => {
          state.errorMsg = msg;
          state.textOnlyMode = true;
          updateStateUi();
        },
        onNetworkFallback: (msg) => {
          state.errorMsg = msg;
          state.textOnlyMode = true;
          updateStateUi();
        }
      });

      window.addEventListener('beforeunload', handlePageAbort);
      window.addEventListener('pagehide', handlePageAbort);
      document.addEventListener('visibilitychange', handleVisibilityAbort);

      startElapsedTimer();
      renderLiveScreen();

      if (state.useCamera) {
        const selfVideo = document.getElementById('iv-self-video');
        window.InterviewCamera?.startCamera(selfVideo)
          .then(() => {
            state.cameraActive = true;
            updateCameraTileUi();
          })
          .catch(() => {
            state.useCamera = false;
            state.cameraActive = false;
            updateCameraTileUi();
          });
      }

      // Speak opening interviewer question
      const openingSay = payload.opening_turn?.say || 'Welcome to your TCS Ninja practice interview. Please introduce yourself briefly.';
      await runInterviewerSpeech(openingSay, payload.opening_turn?.type === 'closing');
    } catch (err) {
      cleanupAllResources();
      state.errorMsg = err.message || 'Could not start interview.';
      renderPrecheck();
    }
  }

  // ── 3. State Machine Transitions ────────────────────────────
  function setMachineState(nextState) {
    state.machineState = nextState;
    logDebug('state', nextState);
    updateStateUi();
  }

  async function runInterviewerSpeech(text, isClosing = false) {
    clearTurnTimers();
    state.recognizer?.stop(); // Echo fix: never run STT while interviewer speaks
    state.lastInterviewerText = text;
    state.captions.push({ speaker: 'interviewer', text });
    updateCaptionsAndBufferUi();

    setMachineState(isClosing ? S.CLOSING : S.INTERVIEWER_SPEAKING);

    if (!state.noVoicesWarned) {
      await window.BrowserVoiceProvider.speakSentences(text, {
        voiceURI: state.selectedVoiceURI,
        rate: state.browserConfig.ttsRate
      });
    } else {
      // Captions-only brief pause if no system voices exist
      await new Promise(r => setTimeout(r, 1200));
    }

    if (state.machineState === S.ENDED || !state.sessionId) return;

    if (isClosing) {
      await endInterview('completed');
      return;
    }

    // 300ms delay after TTS ends before starting STT
    setTimeout(() => {
      if (state.machineState === S.ENDED || !state.sessionId) return;
      enterListeningState();
    }, Number(state.browserConfig.sttRestartDelayMs || 300));
  }

  function enterListeningState() {
    state.liveCandidateText = '';
    state.interimCandidateText = '';
    state.lastSpeechActivityMs = Date.now();
    state.prompted10s = false;
    state.prompted25s = false;
    setMachineState(S.LISTENING);

    if (!state.textOnlyMode && !state.isMuted) {
      state.recognizer?.start(true);
    }

    startNoSpeechMonitor();
  }

  function resetSilenceCountdown() {
    if (state.silenceTimer) {
      clearInterval(state.silenceTimer);
      state.silenceTimer = null;
    }
    state.silenceRemaining = null;
    updateCountdownUi();

    if (state.machineState !== S.LISTENING) return;

    const totalSec = Number(state.browserConfig.silenceCountdownSeconds || 4);
    const minWords = Number(state.browserConfig.minWordsToSubmit || 3);

    // Wait 1s of quiet before showing the 4..1 countdown
    const activityAtStart = state.lastSpeechActivityMs;
    state.silenceTimer = setInterval(() => {
      if (state.machineState !== S.LISTENING) {
        clearTurnTimers();
        return;
      }
      const quietSec = (Date.now() - activityAtStart) / 1000;
      const combined = [state.liveCandidateText, state.interimCandidateText].filter(Boolean).join(' ').trim();
      const wordCount = combined ? combined.split(/\s+/).length : 0;

      if (wordCount < minWords) {
        state.silenceRemaining = null;
        updateCountdownUi();
        return;
      }

      const rem = Math.ceil(totalSec - quietSec);
      if (rem <= 0) {
        clearTurnTimers();
        submitCandidateTurn(combined, 'voice');
      } else if (quietSec >= 1) {
        state.silenceRemaining = rem;
        updateCountdownUi();
      }
    }, 250);
  }

  function startNoSpeechMonitor() {
    if (state.noSpeechTimer) clearInterval(state.noSpeechTimer);
    const promptAt = Number(state.browserConfig.noSpeechPromptSeconds || 10);
    const repeatAt = Number(state.browserConfig.noSpeechRepeatSeconds || 25);

    state.noSpeechTimer = setInterval(async () => {
      if (state.machineState !== S.LISTENING) return;
      const combined = [state.liveCandidateText, state.interimCandidateText].filter(Boolean).join(' ').trim();
      if (combined.length > 0) return;

      const idleSec = (Date.now() - state.lastSpeechActivityMs) / 1000;

      if (!state.prompted10s && idleSec >= promptAt) {
        state.prompted10s = true;
        logDebug('no_speech_10s', 'Take your time prompt');
        state.recognizer?.stop();
        await window.BrowserVoiceProvider.speakSentences('Take your time.', {
          voiceURI: state.selectedVoiceURI,
          rate: state.browserConfig.ttsRate
        });
        if (state.machineState === S.LISTENING && !state.textOnlyMode && !state.isMuted) {
          setTimeout(() => state.recognizer?.start(false), 300);
        }
      } else if (!state.prompted25s && idleSec >= repeatAt) {
        state.prompted25s = true;
        logDebug('no_speech_25s', 'Offer repeat or move on');
        state.recognizer?.stop();
        await window.BrowserVoiceProvider.speakSentences('Would you like me to repeat the question, or should we move on?', {
          voiceURI: state.selectedVoiceURI,
          rate: state.browserConfig.ttsRate
        });
        if (state.machineState === S.LISTENING && !state.textOnlyMode && !state.isMuted) {
          setTimeout(() => state.recognizer?.start(false), 300);
        }
      }
    }, 1000);
  }

  async function submitCandidateTurn(rawText, inputMode = 'voice', isRetry = false) {
    if (!isRetry && state.machineState !== S.LISTENING) return;
    const text = String(rawText || '').trim();
    if (!text) return;

    clearTurnTimers();
    state.recognizer?.stop();
    state.connectionErrorInfo = null;
    setMachineState(S.PROCESSING);

    if (!isRetry) {
      state.captions.push({ speaker: 'candidate', text });
      state.liveCandidateText = '';
      state.interimCandidateText = '';
      updateCaptionsAndBufferUi();
    }

    try {
      const token = await getAccessToken();
      const res = await fetch('/api/interview/next-turn', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          session_id: state.sessionId,
          candidate_text: text,
          input_mode: inputMode
        })
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(payload.error || `HTTP ${res.status}`);
        err.errorType = payload.errorType || 'server_error';
        err.statusCode = payload.statusCode || res.status;
        err.fatal = Boolean(payload.fatal);
        throw err;
      }

      state.consecutiveTurnFailures = 0;
      state.lastFailedTurn = null;
      state.connectionErrorInfo = null;
      state.lastLlmLatencyMs = payload.latency_ms ?? null;
      logDebug('llm_turn', `${payload.response?.type} (${state.lastLlmLatencyMs}ms)`);
      updateStateUi();

      const say = payload.response?.say || 'Thank you. Let us continue.';
      const isClosing = payload.response?.type === 'closing';
      await runInterviewerSpeech(say, isClosing);
    } catch (err) {
      state.consecutiveTurnFailures += 1;
      state.lastFailedTurn = { text, inputMode };
      const errType = err.errorType || 'network_error';
      const statusCode = err.statusCode || 0;
      logDebug('llm_error', `${errType} (${statusCode}) ${err.message}`);

      if (err.fatal || state.consecutiveTurnFailures >= 2) {
        state.connectionErrorInfo = {
          errorType: errType,
          statusCode,
          message: err.message
        };
        setMachineState(S.IDLE);
        renderLiveScreen();
        return;
      }

      await runInterviewerSpeech('Sorry, could you repeat that?', false);
    }
  }

  function startElapsedTimer() {
    if (state.elapsedInterval) clearInterval(state.elapsedInterval);
    state.elapsedInterval = setInterval(() => {
      if (state.machineState === S.ENDED || state.machineState === S.IDLE) return;
      const elapsed = Math.floor((Date.now() - state.startedAtMs) / 1000);
      const remaining = Math.max(0, state.hardStopSeconds - elapsed);

      const timerEl = document.getElementById('iv-elapsed-timer');
      if (timerEl) {
        timerEl.textContent = `${formatMmSs(elapsed)} · ${formatMmSs(remaining)} left`;
      }

      if (elapsed >= state.hardStopSeconds) {
        endInterview('timeout');
      }
    }, 1000);
  }

  async function endInterview(endReason = 'user_ended', customMsg = '') {
    if (state.machineState === S.ENDED) return;
    const sid = state.sessionId;
    const elapsed = Math.round((Date.now() - state.startedAtMs) / 1000);

    setMachineState(S.ENDED);
    cleanupAllResources();

    if (sid) {
      try {
        const token = await getAccessToken();
        await fetch('/api/interview/end', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ sessionId: sid, endReason, durationSeconds: elapsed })
        });
      } catch (_) {}
    }

    state.sessionId = null;
    state.errorMsg = customMsg;
    renderEndedScreen();
  }

  // ── 4. Live UI Updaters ─────────────────────────────────────
  function updateStateUi() {
    const orb = document.getElementById('iv-orb');
    const label = document.getElementById('iv-orb-label');
    const doneBtn = document.getElementById('iv-done-answering-btn');
    const debugStateEl = document.getElementById('iv-debug-state');
    const debugLatEl = document.getElementById('iv-debug-latency');

    const orbClassMap = {
      [S.INTERVIEWER_SPEAKING]: 'speaking',
      [S.CLOSING]: 'speaking',
      [S.LISTENING]: 'listening',
      [S.PROCESSING]: 'thinking'
    };
    const labelMap = {
      [S.INTERVIEWER_SPEAKING]: 'Speaking...',
      [S.CLOSING]: 'Wrapping up...',
      [S.LISTENING]: state.textOnlyMode ? 'Listening (text mode)...' : 'Listening...',
      [S.PROCESSING]: 'Thinking...'
    };

    if (orb) orb.className = `iv-orb iv-orb-${orbClassMap[state.machineState] || 'thinking'}`;
    if (label) label.textContent = labelMap[state.machineState] || 'Ready';
    if (doneBtn) doneBtn.disabled = state.machineState !== S.LISTENING;
    if (debugStateEl) debugStateEl.textContent = state.machineState;
    if (debugLatEl) debugLatEl.textContent = state.lastLlmLatencyMs !== null ? `${state.lastLlmLatencyMs} ms` : '—';
  }

  function updateCountdownUi() {
    const badge = document.getElementById('iv-countdown-badge');
    const debugCd = document.getElementById('iv-debug-countdown');
    if (badge) {
      if (state.silenceRemaining !== null && state.machineState === S.LISTENING) {
        badge.style.display = 'inline-flex';
        badge.textContent = `Ending your answer in ${state.silenceRemaining}...`;
      } else {
        badge.style.display = 'none';
      }
    }
    if (debugCd) {
      debugCd.textContent = state.silenceRemaining !== null ? `${state.silenceRemaining}s` : '—';
    }
  }

  function updateCaptionsAndBufferUi() {
    const box = document.getElementById('iv-captions-stream');
    if (!box) return;

    const items = [...state.captions];
    const liveBuf = [state.liveCandidateText, state.interimCandidateText].filter(Boolean).join(' ').trim();
    if (liveBuf && state.machineState === S.LISTENING) {
      items.push({ speaker: 'candidate', text: liveBuf, interim: true });
    }

    if (items.length === 0) {
      box.innerHTML = '<p class="sb-card-subtitle" style="margin: 0;">Captions will appear here...</p>';
      return;
    }

    box.innerHTML = items.slice(-8).map(c => `
      <div class="iv-cap-line ${c.speaker === 'interviewer' ? 'interviewer' : 'candidate'}">
        <strong>${c.speaker === 'interviewer' ? 'Interviewer' : 'You'}:</strong>
        <span style="${c.interim ? 'opacity: 0.78;' : ''}">${escapeHtml(c.text)}</span>
      </div>
    `).join('');
    box.scrollTop = box.scrollHeight;
  }

  function updateCameraTileUi() {
    const tile = document.getElementById('iv-self-tile');
    const toggleBtn = document.getElementById('iv-cam-toggle-btn');
    if (tile) tile.style.display = state.useCamera ? 'block' : 'none';
    if (toggleBtn) toggleBtn.textContent = state.useCamera ? '📷 Camera off' : '📷 Camera on';
  }

  function renderLiveScreen() {
    const root = getContainer();
    if (!root) return;

    const debugHtml = state.debugInterview ? `
      <div class="iv-debug-card" id="iv-debug-panel">
        <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
          <strong>Debug Panel (DEBUG_INTERVIEW=true)</strong>
          <span>Model: <code>${escapeHtml(state.textModel)}</code></span>
        </div>
        <div style="margin-top: 6px; display: flex; gap: 12px; flex-wrap: wrap;">
          <span>State: <code id="iv-debug-state">${escapeHtml(state.machineState)}</code></span>
          <span>Silence countdown: <code id="iv-debug-countdown">—</code></span>
          <span>LLM latency: <code id="iv-debug-latency">—</code></span>
        </div>
        <div id="iv-debug-events" class="iv-debug-events"></div>
      </div>
    ` : '';

    root.innerHTML = `
      <article class="sb-card iv-call-card">
        <div class="iv-call-header">
          <div>
            <h2 class="sb-card-title" style="margin: 0;">Interviewer, TCS practice panel</h2>
            <p class="sb-card-subtitle" style="margin: 2px 0 0;">Stage 3 · Technical &amp; Managerial Practice</p>
          </div>
          <div class="ts-btn-row">
            <span id="iv-elapsed-timer" class="fn-timer-pill">00:00 · ${formatMmSs(state.hardStopSeconds)} left</span>
          </div>
        </div>

        ${state.noVoicesWarned ? `
          <div class="pl-practice-disclaimer" style="margin-top: 0;">
            No speech synthesis voices are available in this browser — showing captions only.
          </div>
        ` : ''}

        ${state.connectionErrorInfo ? `
          <div class="pl-error-banner" role="alert" style="margin-top: 0;">
            <strong>Interviewer connection problem. You can retry or end the interview.</strong>
            ${state.debugInterview ? `<div style="margin-top: 4px; font-size: 12px;">Error type: <code>${escapeHtml(state.connectionErrorInfo.errorType)}</code> · Status: <code>${escapeHtml(state.connectionErrorInfo.statusCode)}</code></div>` : ''}
            <div class="ts-btn-row" style="margin-top: 10px;">
              <button type="button" class="sb-btn" id="iv-retry-turn-btn" style="padding: 8px 14px;">Retry</button>
              <button type="button" class="nt-nav-btn" id="iv-banner-end-btn">End interview</button>
            </div>
          </div>
        ` : ''}

        ${state.errorMsg ? `<div class="pl-error-banner" role="alert">${escapeHtml(state.errorMsg)}</div>` : ''}

        <div class="iv-stage-arena">
          <div class="iv-orb-stage">
            <div id="iv-orb" class="iv-orb iv-orb-thinking" aria-hidden="true">
              <div class="iv-orb-core"></div>
            </div>
            <div id="iv-orb-label" class="iv-orb-label">Thinking...</div>
            <span id="iv-countdown-badge" class="sb-pill sb-pill-amber" style="display: none;">Ending your answer in 4...</span>
          </div>

          <div id="iv-self-tile" class="iv-self-tile" style="display: ${state.useCamera ? 'block' : 'none'};">
            <video id="iv-self-video" class="iv-mirrored-video" autoplay muted playsinline></video>
            <span class="iv-cam-badge">Camera on - not recorded</span>
          </div>
        </div>

        <div class="iv-controls-bar">
          <button type="button" class="sb-btn iv-touch-btn" id="iv-done-answering-btn" disabled>
            Done answering
          </button>
          <button type="button" class="nt-nav-btn iv-touch-btn" id="iv-mute-btn">
            ${state.isMuted ? '🔇 Unmute' : '🎙️ Mute'}
          </button>
          <button type="button" class="nt-nav-btn iv-touch-btn" id="iv-cam-toggle-btn">
            ${state.useCamera ? '📷 Camera off' : '📷 Camera on'}
          </button>
          <button type="button" class="nt-nav-btn iv-touch-btn" id="iv-captions-toggle-btn">
            ${state.showCaptions ? 'Hide captions' : 'Show captions'}
          </button>
          <button type="button" class="sb-btn iv-touch-btn" id="iv-end-btn" style="background: #B84232;">
            End interview
          </button>
        </div>

        <!-- Always-available Type Instead box -->
        <div class="iv-typebox-wrap">
          <input
            type="text"
            id="iv-type-input"
            class="nt-search-input"
            placeholder="Type instead (or press Enter to send your answer)..."
            aria-label="Type your interview answer"
          >
          <button type="button" class="nt-nav-btn" id="iv-send-typed-btn">Send</button>
        </div>

        <div id="iv-confirm-end-box" class="fn-confirm-box" style="display: ${state.confirmEndOpen ? 'block' : 'none'};">
          <p style="margin: 0 0 10px;"><strong>End this practice interview?</strong> Your transcript so far will be saved.</p>
          <div class="ts-btn-row">
            <button type="button" class="sb-btn" id="iv-confirm-end-yes" style="background: #B84232;">Yes, end interview</button>
            <button type="button" class="nt-nav-btn" id="iv-confirm-end-no">Continue interview</button>
          </div>
        </div>

        <div id="iv-captions-wrap" class="iv-captions-box" style="display: ${state.showCaptions ? 'block' : 'none'};">
          <div id="iv-captions-stream" class="iv-captions-stream"></div>
        </div>

        ${debugHtml}
      </article>
    `;

    document.getElementById('iv-retry-turn-btn')?.addEventListener('click', () => {
      if (state.lastFailedTurn) {
        submitCandidateTurn(state.lastFailedTurn.text, state.lastFailedTurn.inputMode, true);
      } else {
        state.connectionErrorInfo = null;
        enterListeningState();
      }
    });

    document.getElementById('iv-banner-end-btn')?.addEventListener('click', () => {
      endInterview('error');
    });

    document.getElementById('iv-done-answering-btn')?.addEventListener('click', () => {
      if (state.machineState !== S.LISTENING) return;
      const combined = [state.liveCandidateText, state.interimCandidateText].filter(Boolean).join(' ').trim();
      if (!combined) return;
      submitCandidateTurn(combined, 'voice');
    });

    document.getElementById('iv-mute-btn')?.addEventListener('click', () => {
      state.isMuted = !state.isMuted;
      const btn = document.getElementById('iv-mute-btn');
      if (btn) btn.textContent = state.isMuted ? '🔇 Unmute' : '🎙️ Mute';
      if (state.isMuted) {
        state.recognizer?.stop();
      } else if (state.machineState === S.LISTENING && !state.textOnlyMode) {
        state.recognizer?.start(false);
      }
    });

    document.getElementById('iv-cam-toggle-btn')?.addEventListener('click', async () => {
      const videoEl = document.getElementById('iv-self-video');
      if (state.useCamera) {
        state.useCamera = false;
        window.InterviewCamera?.stopCamera(videoEl);
        state.cameraActive = false;
        updateCameraTileUi();
      } else {
        try {
          state.useCamera = true;
          updateCameraTileUi();
          await window.InterviewCamera?.startCamera(videoEl);
          state.cameraActive = true;
        } catch (err) {
          state.useCamera = false;
          state.cameraActive = false;
          updateCameraTileUi();
        }
      }
    });

    document.getElementById('iv-captions-toggle-btn')?.addEventListener('click', () => {
      state.showCaptions = !state.showCaptions;
      const wrap = document.getElementById('iv-captions-wrap');
      const btn = document.getElementById('iv-captions-toggle-btn');
      if (wrap) wrap.style.display = state.showCaptions ? 'block' : 'none';
      if (btn) btn.textContent = state.showCaptions ? 'Hide captions' : 'Show captions';
    });

    const sendTyped = () => {
      const inp = document.getElementById('iv-type-input');
      const txt = String(inp?.value || '').trim();
      if (!txt || state.machineState !== S.LISTENING) return;
      inp.value = '';
      submitCandidateTurn(txt, 'text');
    };

    document.getElementById('iv-send-typed-btn')?.addEventListener('click', sendTyped);
    document.getElementById('iv-type-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendTyped();
      }
    });

    document.getElementById('iv-end-btn')?.addEventListener('click', () => {
      state.confirmEndOpen = true;
      const box = document.getElementById('iv-confirm-end-box');
      if (box) box.style.display = 'block';
    });

    document.getElementById('iv-confirm-end-no')?.addEventListener('click', () => {
      state.confirmEndOpen = false;
      const box = document.getElementById('iv-confirm-end-box');
      if (box) box.style.display = 'none';
    });

    document.getElementById('iv-confirm-end-yes')?.addEventListener('click', () => {
      endInterview('user_ended');
    });

    updateStateUi();
    updateCaptionsAndBufferUi();
  }

  // ── 5. Ended Placeholder Screen ─────────────────────────────
  function renderEndedScreen() {
    const root = getContainer();
    if (!root) return;

    root.innerHTML = `
      <article class="sb-card">
        <div class="sb-empty-state">
          <div class="sb-empty-icon">🎙️</div>
          <span class="sb-pill sb-pill-peach" style="margin-bottom: 10px;">Session recorded</span>
          <h2 class="sb-empty-title">Interview ended. Your evaluation will appear here soon</h2>
          <p class="sb-empty-text">
            ${state.errorMsg ? escapeHtml(state.errorMsg) : 'Your text transcript has been saved safely. No audio or video was stored.'}
          </p>
          <div class="ts-btn-row" style="justify-content: center;">
            <button type="button" class="sb-btn" id="iv-back-journey-btn">Back to journey</button>
            <button type="button" class="nt-nav-btn" id="iv-ended-delete-btn" style="color: #B84232;">Delete my interview data</button>
          </div>
        </div>
      </article>
    `;

    document.getElementById('iv-back-journey-btn')?.addEventListener('click', () => {
      if (typeof state.onBackToJourney === 'function') state.onBackToJourney();
    });
    document.getElementById('iv-ended-delete-btn')?.addEventListener('click', handleDeleteInterviewData);
  }

  async function handleDeleteInterviewData() {
    if (!window.confirm('Delete all your saved interview sessions and transcripts? This cannot be undone.')) {
      return;
    }
    try {
      const token = await getAccessToken();
      const res = await fetch('/api/interview/end', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not delete interview data.');
      }
      state.captions = [];
      state.errorMsg = '';
      renderPrecheck();
    } catch (err) {
      state.errorMsg = err.message || 'Could not delete interview data.';
      if (state.machineState === S.ENDED) renderEndedScreen();
      else renderPrecheck();
    }
  }

  function mount({ sb, journeyData, onBackToJourney }) {
    state.sb = sb;
    state.journeyData = journeyData;
    state.onBackToJourney = onBackToJourney;
    state.errorMsg = '';
    initPrecheckResources();
  }

  function unmount() {
    stopMicTest();
    if (state.sessionId && state.machineState !== S.ENDED && state.machineState !== S.IDLE) {
      endInterview('user_ended');
    } else {
      cleanupAllResources();
    }
  }

  window.InterviewStage = {
    mount,
    unmount
  };
})();
