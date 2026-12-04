/**
 * SkillBridge — Daily Target & Pomodoro Technique Module
 * - Renders a clean Daily Target summary card on the Dashboard (#card-daily-target-summary)
 * - Renders the full Daily Target settings + Pomodoro Technique timer in the Daily Target tab (#target-tab-root)
 */

(function () {
  const DEFAULT_TITLE = document.title || 'SkillBridge — Dashboard';
  const STORAGE_PREFIX = 'sb_daily_target_v1_';

  const DEFAULT_SETTINGS = {
    pomodoroTarget: 4,
    topicsTarget: 2,
    testsTarget: 1,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    goalNote: 'Complete core topic notes and 1 practice test'
  };

  let storageKey = `${STORAGE_PREFIX}guest`;
  let state = null;
  let savedFeedback = '';

  // Timer runtime state
  let mode = 'focus'; // 'focus' | 'short' | 'long'
  let secondsLeft = DEFAULT_SETTINGS.focusMinutes * 60;
  let totalSeconds = DEFAULT_SETTINGS.focusMinutes * 60;
  let timerId = null;
  let statusBanner = '';

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function loadState() {
    const today = getTodayKey();
    let saved = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) saved = JSON.parse(raw);
    } catch (_) {
      saved = null;
    }

    const settings = {
      pomodoroTarget: clampInt(saved?.settings?.pomodoroTarget, 1, 16, DEFAULT_SETTINGS.pomodoroTarget),
      topicsTarget: clampInt(saved?.settings?.topicsTarget, 0, 20, DEFAULT_SETTINGS.topicsTarget),
      testsTarget: clampInt(saved?.settings?.testsTarget, 0, 20, DEFAULT_SETTINGS.testsTarget),
      focusMinutes: clampInt(saved?.settings?.focusMinutes, 5, 90, DEFAULT_SETTINGS.focusMinutes),
      shortBreakMinutes: clampInt(saved?.settings?.shortBreakMinutes, 1, 30, DEFAULT_SETTINGS.shortBreakMinutes),
      longBreakMinutes: clampInt(saved?.settings?.longBreakMinutes, 5, 60, DEFAULT_SETTINGS.longBreakMinutes),
      goalNote: typeof saved?.settings?.goalNote === 'string'
        ? saved.settings.goalNote.slice(0, 140)
        : DEFAULT_SETTINGS.goalNote
    };

    const sameDay = saved?.progress?.date === today;
    const progress = {
      date: today,
      pomodorosDone: sameDay ? clampInt(saved.progress.pomodorosDone, 0, 99, 0) : 0,
      topicsDone: sameDay ? clampInt(saved.progress.topicsDone, 0, 99, 0) : 0,
      testsDone: sameDay ? clampInt(saved.progress.testsDone, 0, 99, 0) : 0
    };

    state = { settings, progress };
    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota issues safely
    }
  }

  function getModeMinutes(targetMode) {
    if (targetMode === 'short') return state.settings.shortBreakMinutes;
    if (targetMode === 'long') return state.settings.longBreakMinutes;
    return state.settings.focusMinutes;
  }

  function getModeLabel(targetMode) {
    if (targetMode === 'short') return 'Short Break';
    if (targetMode === 'long') return 'Long Break';
    return 'Focus Session';
  }

  function formatClock(secs) {
    const safe = Math.max(0, Math.floor(secs));
    const mm = String(Math.floor(safe / 60)).padStart(2, '0');
    const ss = String(safe % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function playChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    } catch (_) {
      // Audio playback may be blocked without user interaction
    }
  }

  function stopTimerInterval() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    document.title = DEFAULT_TITLE;
  }

  function setMode(nextMode, autoStart = false) {
    stopTimerInterval();
    mode = nextMode;
    totalSeconds = getModeMinutes(nextMode) * 60;
    secondsLeft = totalSeconds;
    if (autoStart) {
      startTimer();
    } else {
      renderAll();
    }
  }

  function completeCurrentSession(fromTimer = false) {
    stopTimerInterval();
    if (fromTimer) playChime();

    if (mode === 'focus') {
      state.progress.pomodorosDone += 1;
      saveState();
      const nextBreak = state.progress.pomodorosDone % 4 === 0 ? 'long' : 'short';
      statusBanner = nextBreak === 'long'
        ? `Pomodoro #${state.progress.pomodorosDone} complete! Time for a ${state.settings.longBreakMinutes}m long break.`
        : `Pomodoro #${state.progress.pomodorosDone} complete! Take a ${state.settings.shortBreakMinutes}m short break.`;
      setMode(nextBreak, false);
    } else {
      statusBanner = 'Break finished! Ready for your next focus sprint.';
      setMode('focus', false);
    }
  }

  function startTimer() {
    if (timerId !== null) return;
    statusBanner = '';
    document.title = `${formatClock(secondsLeft)} • ${getModeLabel(mode)} | SkillBridge`;
    timerId = setInterval(() => {
      secondsLeft -= 1;
      if (secondsLeft <= 0) {
        completeCurrentSession(true);
        return;
      }
      document.title = `${formatClock(secondsLeft)} • ${getModeLabel(mode)} | SkillBridge`;
      updateTimerDom();
    }, 1000);
    renderAll();
  }

  function pauseTimer() {
    stopTimerInterval();
    renderAll();
  }

  function resetTimer() {
    stopTimerInterval();
    totalSeconds = getModeMinutes(mode) * 60;
    secondsLeft = totalSeconds;
    statusBanner = '';
    renderAll();
  }

  function updateTimerDom() {
    const clockEl = document.getElementById('dt-pomo-clock');
    const dashClockEl = document.getElementById('dt-dash-live-clock');
    const ringEl = document.getElementById('dt-pomo-ring-arc');
    const formatted = formatClock(secondsLeft);
    if (clockEl) clockEl.textContent = formatted;
    if (dashClockEl) dashClockEl.textContent = `${formatted} • ${getModeLabel(mode)}`;
    if (ringEl) {
      const r = 46;
      const circumference = 2 * Math.PI * r;
      const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
      const elapsedRatio = 1 - ratio;
      ringEl.style.strokeDashoffset = (circumference * (1 - elapsedRatio)).toFixed(2);
    }
  }

  function calcOverallTargetPct() {
    const { pomodoroTarget, topicsTarget, testsTarget } = state.settings;
    const { pomodorosDone, topicsDone, testsDone } = state.progress;
    const parts = [];
    if (pomodoroTarget > 0) parts.push(Math.min(1, pomodorosDone / pomodoroTarget));
    if (topicsTarget > 0) parts.push(Math.min(1, topicsDone / topicsTarget));
    if (testsTarget > 0) parts.push(Math.min(1, testsDone / testsTarget));
    if (parts.length === 0) return 0;
    const avg = parts.reduce((sum, v) => sum + v, 0) / parts.length;
    return Math.round(avg * 100);
  }

  function buildTargetRowHtml(key, label, done, target, showControls = true) {
    const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : (done > 0 ? 100 : 0);
    const isComplete = target > 0 && done >= target;
    return `
      <div class="dt-target-row">
        <div class="dt-target-row-top">
          <span class="dt-target-label">
            ${escapeHtml(label)}
            ${isComplete ? '<span class="dt-done-badge">Done</span>' : ''}
          </span>
          <div class="dt-target-right">
            <span class="dt-target-count">${done} / ${target}</span>
            ${showControls ? `
              <button type="button" class="dt-step-btn" data-dt-adj="${key}:-1" aria-label="Decrease ${escapeHtml(label)}">−</button>
              <button type="button" class="dt-step-btn" data-dt-adj="${key}:1" aria-label="Increase ${escapeHtml(label)}">+</button>
            ` : ''}
          </div>
        </div>
        <div class="sb-prog-track">
          <div class="sb-prog-fill" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }

  // ── 1. Dashboard Summary Card (Read-only Target Overview) ─────
  function renderDashboardSummary() {
    const container = document.getElementById('card-daily-target-summary');
    if (!container || !state) return;

    const s = state.settings;
    const p = state.progress;
    const overallPct = calcOverallTargetPct();
    const isRunning = timerId !== null;
    const cycleCount = p.pomodorosDone % 4 === 0 && p.pomodorosDone > 0 ? 4 : (p.pomodorosDone % 4);

    container.innerHTML = `
      <div class="dt-summary-strip" style="margin-bottom: 14px;">
        <div>
          <div class="dt-summary-kicker">Today's Focus</div>
          <div class="dt-goal-note">${escapeHtml(s.goalNote || 'Stay consistent with your daily study target.')}</div>
        </div>
        <div class="dt-summary-badges">
          <span class="dt-overall-pill">${overallPct}% today</span>
          <span class="dt-pomo-chip" id="dt-dash-live-clock">
            ${isRunning ? `${formatClock(secondsLeft)} • ${getModeLabel(mode)}` : `Pomodoro: ${s.focusMinutes}m / ${s.shortBreakMinutes}m · ${cycleCount}/4`}
          </span>
        </div>
      </div>

      <div class="dt-dash-grid">
        ${buildTargetRowHtml('pomodorosDone', `Pomodoro Sessions (${s.focusMinutes}m)`, p.pomodorosDone, s.pomodoroTarget, false)}
        ${buildTargetRowHtml('topicsDone', 'Topics / Notes Studied', p.topicsDone, s.topicsTarget, false)}
        ${buildTargetRowHtml('testsDone', 'Practice Tests Completed', p.testsDone, s.testsTarget, false)}
      </div>
    `;
  }

  // ── 2. Dedicated Daily Target Tab (Settings + Progress + Timer) ──
  function renderTargetTab() {
    const root = document.getElementById('target-tab-root');
    if (!root || !state) return;

    const s = state.settings;
    const p = state.progress;
    const overallPct = calcOverallTargetPct();
    const isRunning = timerId !== null;

    const r = 46;
    const circumference = 2 * Math.PI * r;
    const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
    const elapsedRatio = 1 - ratio;
    const dashOffset = (circumference * (1 - elapsedRatio)).toFixed(2);

    const cycleCount = p.pomodorosDone % 4 === 0 && p.pomodorosDone > 0 ? 4 : (p.pomodorosDone % 4);
    const cycleDotsHtml = [1, 2, 3, 4].map(n => `
      <span class="dt-cycle-dot ${n <= cycleCount ? 'filled' : ''}" title="Pomodoro cycle ${n} of 4"></span>
    `).join('');

    root.innerHTML = `
      <div class="dt-tab-stack">
        <!-- Top: Progress + Pomodoro Timer -->
        <article class="sb-card">
          <div class="dt-layout">
            <!-- Left: Daily Target Breakdown with +/- Controls -->
            <div class="dt-targets-col">
              <div class="dt-summary-strip">
                <div>
                  <div class="dt-summary-kicker">Today's Target Progress</div>
                  <div class="dt-goal-note">${escapeHtml(s.goalNote || 'Stay consistent with your daily study target.')}</div>
                </div>
                <span class="dt-overall-pill">${overallPct}% today</span>
              </div>

              <div class="dt-targets-list">
                ${buildTargetRowHtml('pomodorosDone', `Pomodoro Sessions (${s.focusMinutes}m)`, p.pomodorosDone, s.pomodoroTarget, true)}
                ${buildTargetRowHtml('topicsDone', 'Topics / Notes Studied', p.topicsDone, s.topicsTarget, true)}
                ${buildTargetRowHtml('testsDone', 'Practice Tests Completed', p.testsDone, s.testsTarget, true)}
              </div>
            </div>

            <!-- Right: Pomodoro Technique Timer -->
            <div class="dt-pomo-col">
              <div class="dt-pomo-modes" role="tablist" aria-label="Pomodoro mode">
                <button type="button" class="dt-mode-btn ${mode === 'focus' ? 'active' : ''}" data-dt-mode="focus">Focus (${s.focusMinutes}m)</button>
                <button type="button" class="dt-mode-btn ${mode === 'short' ? 'active' : ''}" data-dt-mode="short">Short (${s.shortBreakMinutes}m)</button>
                <button type="button" class="dt-mode-btn ${mode === 'long' ? 'active' : ''}" data-dt-mode="long">Long (${s.longBreakMinutes}m)</button>
              </div>

              <div class="dt-pomo-ring-wrap">
                <svg class="dt-pomo-svg" viewBox="0 0 112 112" aria-hidden="true">
                  <circle cx="56" cy="56" r="${r}" fill="none" stroke="#EFE4D7" stroke-width="8" />
                  <circle
                    id="dt-pomo-ring-arc"
                    cx="56" cy="56" r="${r}"
                    fill="none"
                    stroke="${mode === 'focus' ? '#6B4226' : '#D98653'}"
                    stroke-width="8"
                    stroke-linecap="round"
                    stroke-dasharray="${circumference.toFixed(2)}"
                    stroke-dashoffset="${dashOffset}"
                    transform="rotate(-90 56 56)"
                  />
                </svg>
                <div class="dt-pomo-center">
                  <div class="dt-pomo-clock" id="dt-pomo-clock">${formatClock(secondsLeft)}</div>
                  <div class="dt-pomo-phase">${getModeLabel(mode)}</div>
                </div>
              </div>

              <div class="dt-pomo-cycles">
                <span class="dt-cycles-label">Cycle</span>
                <div class="dt-cycle-dots">${cycleDotsHtml}</div>
                <span class="dt-cycles-hint">${s.focusMinutes}m focus → ${s.shortBreakMinutes}m break</span>
              </div>

              ${statusBanner ? `<div class="dt-pomo-status">${escapeHtml(statusBanner)}</div>` : ''}

              <div class="dt-pomo-controls">
                ${isRunning
                  ? '<button type="button" class="sb-espresso-mini" id="dt-pause-btn">Pause</button>'
                  : `<button type="button" class="sb-espresso-mini" id="dt-start-btn">${secondsLeft < totalSeconds ? 'Resume' : 'Start Focus'}</button>`
                }
                <button type="button" class="sb-outline-mini" id="dt-reset-btn">Reset</button>
                <button type="button" class="dt-skip-btn" id="dt-complete-btn" title="Mark current session done">Done ✓</button>
              </div>
            </div>
          </div>
        </article>

        <!-- Bottom: Configure Daily Target & Pomodoro Settings -->
        <article class="sb-card">
          <div class="sb-card-header-with-icon" style="margin-bottom: 14px;">
            <div class="sb-card-icon-badge" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
            </div>
            <div>
              <h2 class="sb-card-title">Set Daily Target &amp; Pomodoro Timings</h2>
              <p class="sb-card-subtitle">Your targets are saved automatically and shown on your Dashboard</p>
            </div>
          </div>

          <form id="dt-settings-form" class="dt-settings-panel" style="margin-bottom: 0;">
            <div class="dt-settings-grid">
              <label class="dt-field">
                <span>Daily Pomodoros</span>
                <input type="number" id="dt-in-pomodoros" min="1" max="16" value="${s.pomodoroTarget}" required>
              </label>
              <label class="dt-field">
                <span>Topics / Notes per Day</span>
                <input type="number" id="dt-in-topics" min="0" max="20" value="${s.topicsTarget}" required>
              </label>
              <label class="dt-field">
                <span>Practice Tests per Day</span>
                <input type="number" id="dt-in-tests" min="0" max="20" value="${s.testsTarget}" required>
              </label>
              <label class="dt-field">
                <span>Focus Duration (min)</span>
                <input type="number" id="dt-in-focus-min" min="5" max="90" value="${s.focusMinutes}" required>
              </label>
              <label class="dt-field">
                <span>Short Break (min)</span>
                <input type="number" id="dt-in-short-min" min="1" max="30" value="${s.shortBreakMinutes}" required>
              </label>
              <label class="dt-field">
                <span>Long Break (min)</span>
                <input type="number" id="dt-in-long-min" min="5" max="60" value="${s.longBreakMinutes}" required>
              </label>
            </div>
            <label class="dt-field dt-field-full">
              <span>Today's Focus Note</span>
              <input type="text" id="dt-in-goal-note" maxlength="140" placeholder="e.g. Finish SQL Window Functions & 1 test" value="${escapeHtml(s.goalNote)}">
            </label>
            <div class="dt-settings-actions" style="align-items: center;">
              ${savedFeedback ? `<span class="dt-saved-msg">${escapeHtml(savedFeedback)}</span>` : ''}
              <button type="submit" class="sb-espresso-mini">Save Daily Target</button>
            </div>
          </form>
        </article>
      </div>
    `;

    bindTabEvents();
  }

  function renderAll() {
    renderDashboardSummary();
    renderTargetTab();
  }

  function bindTabEvents() {
    const form = document.getElementById('dt-settings-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const nextFocus = clampInt(document.getElementById('dt-in-focus-min')?.value, 5, 90, 25);
        const nextShort = clampInt(document.getElementById('dt-in-short-min')?.value, 1, 30, 5);
        const nextLong = clampInt(document.getElementById('dt-in-long-min')?.value, 5, 60, 15);
        state.settings = {
          pomodoroTarget: clampInt(document.getElementById('dt-in-pomodoros')?.value, 1, 16, 4),
          topicsTarget: clampInt(document.getElementById('dt-in-topics')?.value, 0, 20, 2),
          testsTarget: clampInt(document.getElementById('dt-in-tests')?.value, 0, 20, 1),
          focusMinutes: nextFocus,
          shortBreakMinutes: nextShort,
          longBreakMinutes: nextLong,
          goalNote: String(document.getElementById('dt-in-goal-note')?.value || '').trim().slice(0, 140)
        };
        saveState();
        savedFeedback = 'Daily target saved!';
        if (timerId === null) {
          totalSeconds = getModeMinutes(mode) * 60;
          secondsLeft = totalSeconds;
        }
        renderAll();
        setTimeout(() => {
          savedFeedback = '';
          renderTargetTab();
        }, 2500);
      });
    }

    document.querySelectorAll('#target-tab-root [data-dt-adj]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [field, deltaStr] = String(btn.getAttribute('data-dt-adj') || '').split(':');
        const delta = parseInt(deltaStr, 10) || 0;
        if (Object.prototype.hasOwnProperty.call(state.progress, field)) {
          state.progress[field] = Math.max(0, Math.min(99, (state.progress[field] || 0) + delta));
          saveState();
          renderAll();
        }
      });
    });

    document.querySelectorAll('#target-tab-root [data-dt-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-dt-mode');
        if (nextMode === 'focus' || nextMode === 'short' || nextMode === 'long') {
          statusBanner = '';
          setMode(nextMode, false);
        }
      });
    });

    const startBtn = document.getElementById('dt-start-btn');
    if (startBtn) startBtn.addEventListener('click', startTimer);

    const pauseBtn = document.getElementById('dt-pause-btn');
    if (pauseBtn) pauseBtn.addEventListener('click', pauseTimer);

    const resetBtn = document.getElementById('dt-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', resetTimer);

    const completeBtn = document.getElementById('dt-complete-btn');
    if (completeBtn) completeBtn.addEventListener('click', () => completeCurrentSession(false));
  }

  function init({ user } = {}) {
    storageKey = `${STORAGE_PREFIX}${user?.id || 'guest'}`;
    loadState();
    totalSeconds = getModeMinutes(mode) * 60;
    secondsLeft = totalSeconds;
    renderAll();
  }

  window.DailyTarget = {
    init,
    render: renderAll
  };
})();
