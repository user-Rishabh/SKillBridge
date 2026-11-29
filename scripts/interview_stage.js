/**
 * SkillBridge — Stage 3: Technical & Managerial Voice Interview UI + Gemini Live Session
 * Uses ephemeral tokens (no API key in browser), AudioWorklet 16 kHz PCM capture,
 * 24 kHz PCM playback queue, session resumption, and incremental transcript saving.
 */

(function () {
  let state = {
    sb: null,
    journeyData: null,
    onBackToJourney: null,
    // Pre-check state
    mode: 'precheck', // 'precheck' | 'live' | 'ended'
    micTested: false,
    micTestLevel: 0,
    micTesting: false,
    micTestCapture: null,
    consentChecked: false,
    errorMsg: '',
    // Live session state
    sessionId: null,
    ephemeralToken: '',
    wsUrl: '',
    model: '',
    voiceName: 'Kore',
    hardCapSeconds: 720,
    wrapUpAtSeconds: 660,
    startedAtMs: 0,
    elapsedInterval: null,
    wrapUpSent: false,
    // WebSocket & Audio
    ws: null,
    capture: null,
    player: null,
    resumptionHandle: '',
    reconnectAttempts: 0,
    reconnecting: false,
    intentionalClose: false,
    hasKickedOff: false,
    // Orb & UI
    orbState: 'thinking', // 'listening' | 'thinking' | 'speaking'
    isMuted: false,
    showCaptions: true,
    confirmEndOpen: false,
    // Transcripts & batched persistence
    captions: [], // [{ speaker, text }]
    pendingCandidateText: '',
    pendingInterviewerText: '',
    nextSeq: 1,
    unsavedTurns: [],
    flushTimer: null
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

  async function stopMicTest() {
    state.micTesting = false;
    if (state.micTestCapture) {
      await state.micTestCapture.stop();
      state.micTestCapture = null;
    }
  }

  async function cleanupLiveResources() {
    if (state.elapsedInterval) {
      clearInterval(state.elapsedInterval);
      state.elapsedInterval = null;
    }
    if (state.flushTimer) {
      clearInterval(state.flushTimer);
      state.flushTimer = null;
    }
    if (state.ws) {
      try {
        state.ws.onopen = null;
        state.ws.onmessage = null;
        state.ws.onerror = null;
        state.ws.onclose = null;
        if (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING) {
          state.ws.close();
        }
      } catch (_) {}
      state.ws = null;
    }
    if (state.capture) {
      await state.capture.stop();
      state.capture = null;
    }
    if (state.player) {
      await state.player.close();
      state.player = null;
    }
    window.removeEventListener('beforeunload', handlePageLeave);
    window.removeEventListener('pagehide', handlePageLeave);
  }

  function handlePageLeave() {
    if (state.mode !== 'live' || !state.sessionId) return;
    const elapsed = Math.round((Date.now() - state.startedAtMs) / 1000);
    // Flush any remaining turns & mark session aborted with keepalive
    state.sb?.auth.getSession().then(({ data }) => {
      const token = data?.session?.access_token;
      if (!token) return;
      if (state.unsavedTurns.length > 0) {
        fetch('/api/interview/turns', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ sessionId: state.sessionId, turns: state.unsavedTurns })
        }).catch(() => {});
      }
      fetch('/api/interview/end', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ sessionId: state.sessionId, endReason: 'user_ended', durationSeconds: elapsed })
      }).catch(() => {});
    });
    if (state.capture) state.capture.stop();
    if (state.player) state.player.close();
  }

  // ── 1. Pre-check Screen ─────────────────────────────────────
  function renderPrecheck() {
    state.mode = 'precheck';
    const root = getContainer();
    if (!root) return;

    const support = window.InterviewAudio
      ? window.InterviewAudio.checkBrowserSupport()
      : { supported: false, reason: 'Audio module failed to load. Please refresh.' };

    const canStart = support.supported && state.micTested && state.consentChecked;

    root.innerHTML = `
      <article class="sb-card">
        <span class="sb-pill sb-pill-peach">Stage 3 · Live Voice Practice</span>
        <h2 class="sb-card-title" style="margin-top: 10px;">Technical &amp; Managerial Practice Interview</h2>
        <p class="sb-card-subtitle">Speak naturally with the SkillBridge TCS practice panel. This warm-up session asks 3 fixed questions.</p>

        <ul class="pl-bullet-list" style="margin-top: 12px;">
          <li>Duration: about <strong>12 minutes</strong> maximum.</li>
          <li>Find a quiet place; headphones are recommended to prevent echo.</li>
          <li>You can mute your microphone or end the interview at any time.</li>
        </ul>

        ${!support.supported ? `
          <div class="pl-error-banner" role="alert" style="margin-top: 14px;">
            ${escapeHtml(support.reason)}
          </div>
        ` : ''}

        <div class="iv-mic-test-box">
          <div class="iv-mic-test-head">
            <div>
              <strong>Microphone check</strong>
              <p class="sb-card-subtitle" style="margin: 2px 0 0;">
                ${state.micTested
                  ? 'Microphone ready! Live input detected.'
                  : state.micTesting
                    ? 'Speak a few words to test your microphone level...'
                    : 'Click "Test microphone" and allow browser access.'}
              </p>
            </div>
            <button type="button" class="nt-nav-btn" id="iv-test-mic-btn" ${!support.supported ? 'disabled' : ''}>
              ${state.micTesting ? 'Stop mic test' : (state.micTested ? 'Re-test mic' : 'Test microphone')}
            </button>
          </div>
          <div class="iv-level-bar-bg">
            <div id="iv-level-bar-fill" class="iv-level-bar-fill" style="width: ${Math.round(state.micTestLevel * 100)}%;"></div>
          </div>
        </div>

        <label class="pl-consent-row">
          <input type="checkbox" id="iv-consent-checkbox" ${state.consentChecked ? 'checked' : ''}>
          <span>My voice is sent to Google's Gemini service during the interview. SkillBridge stores only the text transcript, not the audio. I can delete it anytime.</span>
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

    document.getElementById('iv-test-mic-btn')?.addEventListener('click', toggleMicTest);
    document.getElementById('iv-consent-checkbox')?.addEventListener('change', (e) => {
      state.consentChecked = Boolean(e.target.checked);
      const startBtn = document.getElementById('iv-start-btn');
      if (startBtn) startBtn.disabled = !(support.supported && state.micTested && state.consentChecked);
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
          if (lvl > 0.04 && !state.micTested) {
            state.micTested = true;
            const startBtn = document.getElementById('iv-start-btn');
            if (startBtn && state.consentChecked) startBtn.disabled = false;
          }
        }
      });
      // Mark tested once permission & AudioWorklet succeed even in a very quiet room
      state.micTested = true;
      renderPrecheck();
    } catch (err) {
      await stopMicTest();
      state.micTested = false;
      state.errorMsg = err.message || 'Microphone test failed.';
      renderPrecheck();
    }
  }

  // ── 2. Start Session & Live Pipeline ────────────────────────
  async function startInterviewSession() {
    if (state.mode === 'live') return; // 1 session per tab
    await stopMicTest();
    state.errorMsg = '';

    const root = getContainer();
    if (root) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-skeleton sb-skel-title"></div>
          <div class="sb-skeleton sb-skel-box" style="height: 200px; margin-top: 14px;"></div>
          <p class="sb-greeting-sub" style="margin-top: 12px;">Connecting to SkillBridge practice panel...</p>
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
        if (res.status === 404 && !payload.error) {
          throw new Error('API route /api/interview/start not found (404). Please restart "npm run dev".');
        }
        throw new Error(payload.error || 'Could not start interview.');
      }

      state.sessionId = payload.session.id;
      state.ephemeralToken = payload.ephemeral_token;
      state.wsUrl = payload.ws_url;
      state.model = payload.model;
      state.voiceName = payload.voice_name || 'Kore';
      state.hardCapSeconds = Number(payload.hard_cap_seconds || 720);
      state.wrapUpAtSeconds = Number(payload.wrap_up_at_seconds || 660);
      state.startedAtMs = Date.now();
      state.wrapUpSent = false;
      state.resumptionHandle = '';
      state.reconnectAttempts = 0;
      state.reconnecting = false;
      state.intentionalClose = false;
      state.hasKickedOff = false;
      state.orbState = 'thinking';
      state.isMuted = false;
      state.confirmEndOpen = false;
      state.captions = [];
      state.pendingCandidateText = '';
      state.pendingInterviewerText = '';
      state.nextSeq = 1;
      state.unsavedTurns = [];
      state.mode = 'live';

      // Init playback queue (24 kHz PCM) & mic capture (16 kHz PCM)
      state.player = window.InterviewAudio.createAudioPlayer({
        sampleRate: 24000,
        onSpeakingChange: (speaking) => {
          state.orbState = speaking ? 'speaking' : 'listening';
          updateOrbAndStatusUi();
        }
      });

      state.capture = await window.InterviewAudio.createAudioCapture({
        onPcmBase64: (b64) => {
          if (state.ws && state.ws.readyState === WebSocket.OPEN) {
            state.ws.send(JSON.stringify({
              realtimeInput: {
                audio: {
                  mimeType: 'audio/pcm;rate=16000',
                  data: b64
                }
              }
            }));
          }
        }
      });

      window.addEventListener('beforeunload', handlePageLeave);
      window.addEventListener('pagehide', handlePageLeave);

      startElapsedTimer();
      startTurnFlushTimer();
      renderLiveScreen();
      connectLiveWebSocket();
    } catch (err) {
      await cleanupLiveResources();
      if (state.sessionId) {
        await closeSessionOnServer('error');
      }
      state.errorMsg = err.message || 'Could not start interview.';
      renderPrecheck();
    }
  }

  function connectLiveWebSocket() {
    if (state.intentionalClose || state.mode !== 'live') return;

    const url = `${state.wsUrl}?access_token=${encodeURIComponent(state.ephemeralToken)}`;
    const ws = new WebSocket(url);
    state.ws = ws;

    ws.onopen = () => {
      state.reconnectAttempts = 0;
      state.reconnecting = false;
      updateOrbAndStatusUi();

      const setupPayload = {
        setup: {
          model: state.model,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: state.voiceName
                }
              }
            }
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          sessionResumption: state.resumptionHandle ? { handle: state.resumptionHandle } : {},
          contextWindowCompression: {
            triggerTokens: '16000',
            slidingWindow: { targetTokens: '8000' }
          }
        }
      };
      ws.send(JSON.stringify(setupPayload));
    };

    ws.onmessage = async (evt) => {
      try {
        const raw = evt.data instanceof Blob ? await evt.data.text() : String(evt.data || '');
        if (!raw) return;
        const msg = JSON.parse(raw);

        if (msg.setupComplete) {
          if (!state.hasKickedOff) {
            state.hasKickedOff = true;
            ws.send(JSON.stringify({
              clientContent: {
                turns: [{ role: 'user', parts: [{ text: 'Hello, I am ready for the practice interview.' }] }],
                turnComplete: true
              }
            }));
          } else {
            state.orbState = 'listening';
            updateOrbAndStatusUi();
          }
          return;
        }

        if (msg.sessionResumptionUpdate?.newHandle) {
          state.resumptionHandle = msg.sessionResumptionUpdate.newHandle;
        }

        if (msg.goAway) {
          triggerSeamlessReconnect();
          return;
        }

        const sc = msg.serverContent;
        if (!sc) return;

        if (sc.interrupted) {
          state.player?.interrupt();
          finalizePendingSpeakerTurn('interviewer');
          state.orbState = 'listening';
          updateOrbAndStatusUi();
        }

        if (sc.inputTranscription?.text) {
          state.pendingCandidateText += sc.inputTranscription.text;
          updateCaptionsUi();
        }

        if (sc.outputTranscription?.text) {
          finalizePendingSpeakerTurn('candidate');
          state.pendingInterviewerText += sc.outputTranscription.text;
          updateCaptionsUi();
        }

        const parts = sc.modelTurn?.parts || [];
        for (const p of parts) {
          if (p.inlineData?.data && String(p.inlineData?.mimeType || '').startsWith('audio/pcm')) {
            state.player?.enqueueBase64Pcm(p.inlineData.data);
          }
        }

        if (sc.turnComplete) {
          finalizePendingSpeakerTurn('candidate');
          finalizePendingSpeakerTurn('interviewer');
          flushTurnsToServer();
        }
      } catch (err) {
        console.warn('Live message parse warning:', err.message);
      }
    };

    ws.onerror = () => {
      // Handled by onclose reconnect flow
    };

    ws.onclose = () => {
      if (state.intentionalClose || state.mode !== 'live') return;
      triggerSeamlessReconnect();
    };
  }

  function triggerSeamlessReconnect() {
    if (state.intentionalClose || state.mode !== 'live') return;
    if (state.reconnectAttempts >= 3) {
      endInterview('error', 'Connection lost repeatedly. Your transcript so far has been saved.');
      return;
    }

    state.reconnectAttempts += 1;
    state.reconnecting = true;
    updateOrbAndStatusUi();

    if (state.ws) {
      try {
        state.ws.onclose = null;
        state.ws.close();
      } catch (_) {}
      state.ws = null;
    }

    setTimeout(() => {
      if (!state.intentionalClose && state.mode === 'live') {
        connectLiveWebSocket();
      }
    }, 800 * state.reconnectAttempts);
  }

  function finalizePendingSpeakerTurn(speaker) {
    if (speaker === 'candidate') {
      const txt = state.pendingCandidateText.trim();
      if (txt) {
        state.captions.push({ speaker: 'candidate', text: txt });
        state.unsavedTurns.push({ seq: state.nextSeq++, speaker: 'candidate', text: txt });
        state.pendingCandidateText = '';
        updateCaptionsUi();
      }
    } else {
      const txt = state.pendingInterviewerText.trim();
      if (txt) {
        state.captions.push({ speaker: 'interviewer', text: txt });
        state.unsavedTurns.push({ seq: state.nextSeq++, speaker: 'interviewer', text: txt });
        state.pendingInterviewerText = '';
        updateCaptionsUi();
      }
    }
  }

  function startTurnFlushTimer() {
    if (state.flushTimer) clearInterval(state.flushTimer);
    state.flushTimer = setInterval(flushTurnsToServer, 6000);
  }

  async function flushTurnsToServer() {
    if (!state.sessionId || state.unsavedTurns.length === 0) return;
    const batch = [...state.unsavedTurns];
    state.unsavedTurns = [];
    try {
      const token = await getAccessToken();
      const res = await fetch('/api/interview/turns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ sessionId: state.sessionId, turns: batch })
      });
      if (!res.ok) {
        // Put back so next flush retries
        state.unsavedTurns = [...batch, ...state.unsavedTurns];
      }
    } catch (_) {
      state.unsavedTurns = [...batch, ...state.unsavedTurns];
    }
  }

  function startElapsedTimer() {
    if (state.elapsedInterval) clearInterval(state.elapsedInterval);
    state.elapsedInterval = setInterval(() => {
      if (state.mode !== 'live') return;
      const elapsed = Math.floor((Date.now() - state.startedAtMs) / 1000);
      const remaining = Math.max(0, state.hardCapSeconds - elapsed);

      const timerEl = document.getElementById('iv-elapsed-timer');
      if (timerEl) {
        timerEl.textContent = `${formatMmSs(elapsed)} · ${formatMmSs(remaining)} left`;
      }

      if (elapsed >= state.wrapUpAtSeconds && !state.wrapUpSent && state.ws && state.ws.readyState === WebSocket.OPEN) {
        state.wrapUpSent = true;
        state.ws.send(JSON.stringify({
          clientContent: {
            turns: [{ role: 'user', parts: [{ text: '[System notice: 1 minute remaining. Please wrap up the interview politely now.]' }] }],
            turnComplete: true
          }
        }));
      }

      if (elapsed >= state.hardCapSeconds) {
        endInterview('timeout');
      }
    }, 1000);
  }

  async function closeSessionOnServer(endReason) {
    if (!state.sessionId) return;
    const elapsed = Math.round((Date.now() - state.startedAtMs) / 1000);
    try {
      const token = await getAccessToken();
      await fetch('/api/interview/end', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          sessionId: state.sessionId,
          endReason,
          durationSeconds: elapsed
        })
      });
    } catch (_) {}
  }

  async function endInterview(endReason = 'user_ended', customMsg = '') {
    if (state.mode === 'ended') return;
    state.intentionalClose = true;
    finalizePendingSpeakerTurn('candidate');
    finalizePendingSpeakerTurn('interviewer');
    await flushTurnsToServer();
    await cleanupLiveResources();
    await closeSessionOnServer(endReason);

    state.mode = 'ended';
    state.errorMsg = customMsg;
    renderEndedScreen();
  }

  // ── 3. Live Call-style UI ───────────────────────────────────
  function updateOrbAndStatusUi() {
    const orb = document.getElementById('iv-orb');
    const stateLabel = document.getElementById('iv-orb-label');
    const reconn = document.getElementById('iv-reconnecting-pill');
    if (orb) {
      orb.className = `iv-orb iv-orb-${state.orbState}`;
    }
    if (stateLabel) {
      const labels = { listening: 'Listening...', thinking: 'Thinking...', speaking: 'Speaking...' };
      stateLabel.textContent = labels[state.orbState] || 'Listening...';
    }
    if (reconn) {
      reconn.style.display = state.reconnecting ? 'inline-flex' : 'none';
    }
  }

  function updateCaptionsUi() {
    const box = document.getElementById('iv-captions-stream');
    if (!box) return;
    const items = [...state.captions];
    if (state.pendingCandidateText.trim()) {
      items.push({ speaker: 'candidate', text: state.pendingCandidateText.trim() });
    }
    if (state.pendingInterviewerText.trim()) {
      items.push({ speaker: 'interviewer', text: state.pendingInterviewerText.trim() });
    }

    if (items.length === 0) {
      box.innerHTML = '<p class="sb-card-subtitle" style="margin: 0;">Live captions will appear here as you speak...</p>';
      return;
    }

    box.innerHTML = items.slice(-8).map(c => `
      <div class="iv-cap-line ${c.speaker === 'interviewer' ? 'interviewer' : 'candidate'}">
        <strong>${c.speaker === 'interviewer' ? 'Interviewer' : 'You'}:</strong>
        <span>${escapeHtml(c.text)}</span>
      </div>
    `).join('');
    box.scrollTop = box.scrollHeight;
  }

  function renderLiveScreen() {
    const root = getContainer();
    if (!root) return;

    root.innerHTML = `
      <article class="sb-card iv-call-card">
        <div class="iv-call-header">
          <div>
            <h2 class="sb-card-title" style="margin: 0;">Interviewer, TCS practice panel</h2>
            <p class="sb-card-subtitle" style="margin: 2px 0 0;">Stage 3 · Technical &amp; Managerial Warm-up</p>
          </div>
          <div class="ts-btn-row">
            <span id="iv-reconnecting-pill" class="sb-pill sb-pill-amber" style="display: none;">Reconnecting...</span>
            <span id="iv-elapsed-timer" class="fn-timer-pill">00:00 · ${formatMmSs(state.hardCapSeconds)} left</span>
          </div>
        </div>

        <div class="iv-orb-stage">
          <div id="iv-orb" class="iv-orb iv-orb-${state.orbState}" aria-hidden="true">
            <div class="iv-orb-core"></div>
          </div>
          <div id="iv-orb-label" class="iv-orb-label">Thinking...</div>
        </div>

        <div class="iv-controls-bar">
          <button type="button" class="nt-nav-btn iv-touch-btn" id="iv-mute-btn">
            ${state.isMuted ? '🔇 Unmute' : '🎙️ Mute'}
          </button>
          <button type="button" class="nt-nav-btn iv-touch-btn" id="iv-captions-toggle-btn">
            ${state.showCaptions ? 'Hide captions' : 'Show captions'}
          </button>
          <button type="button" class="sb-btn iv-touch-btn" id="iv-end-btn" style="background: #B84232;">
            End interview
          </button>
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
      </article>
    `;

    updateOrbAndStatusUi();
    updateCaptionsUi();

    document.getElementById('iv-mute-btn')?.addEventListener('click', () => {
      state.isMuted = !state.isMuted;
      state.capture?.setMuted(state.isMuted);
      const btn = document.getElementById('iv-mute-btn');
      if (btn) btn.textContent = state.isMuted ? '🔇 Unmute' : '🎙️ Mute';
    });

    document.getElementById('iv-captions-toggle-btn')?.addEventListener('click', () => {
      state.showCaptions = !state.showCaptions;
      const wrap = document.getElementById('iv-captions-wrap');
      const btn = document.getElementById('iv-captions-toggle-btn');
      if (wrap) wrap.style.display = state.showCaptions ? 'block' : 'none';
      if (btn) btn.textContent = state.showCaptions ? 'Hide captions' : 'Show captions';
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
      endInterview('completed');
    });
  }

  // ── 4. Ended Placeholder Screen ─────────────────────────────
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
            ${state.errorMsg ? escapeHtml(state.errorMsg) : 'Your text transcript has been saved safely. No audio was stored.'}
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
      if (state.mode === 'ended') renderEndedScreen();
      else renderPrecheck();
    }
  }

  function mount({ sb, journeyData, onBackToJourney }) {
    state.sb = sb;
    state.journeyData = journeyData;
    state.onBackToJourney = onBackToJourney;
    state.errorMsg = '';
    renderPrecheck();
  }

  function unmount() {
    stopMicTest();
    if (state.mode === 'live') {
      endInterview('user_ended');
    } else {
      cleanupLiveResources();
    }
  }

  window.InterviewStage = {
    mount,
    unmount
  };
})();
