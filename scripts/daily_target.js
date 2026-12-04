/**
 * SkillBridge — Daily Target & Pomodoro Focus Module
 * Features:
 *  - Multiple daily targets with allotted time (minutes) per target
 *  - Read-only target summary on Dashboard (#card-daily-target-summary)
 *  - Full Daily Target manager + Pomodoro timer in Daily Target tab (#target-tab-root)
 *  - Full-desktop Focus Overlay when user clicks "Start Focusing"
 *  - Selectable Timer Sound (Bell Chime, Soft Gong, Digital Beep, Silent) + Test button
 *  - Selectable Timer Theme (Warm Espresso, Midnight Focus, Forest Zen, Sunset Amber, Minimal Light)
 */

(function () {
  const DEFAULT_TITLE = document.title || 'SkillBridge — Dashboard';
  const STORAGE_PREFIX = 'sb_daily_targets_v2_';

  const TIMER_THEMES = [
    { id: 'v-lofi-desk', name: '1 A.M Study Session', videoId: 'lTRiuFIWV54', live: true, video: true },
    { id: 'v-rain-window', name: 'Rainy Window', videoId: 'mPZkdNFkNps', live: true, video: true },
    { id: 'v-fireplace', name: 'Cozy Fireplace', videoId: 'L_LUpnjgPso', live: true, video: true },
    { id: 'v-synthwave', name: 'Synthwave Night', videoId: '4xDzrJKXOOY', live: true, video: true },
    { id: 'v-lofi-girl', name: 'Lofi Girl Radio', videoId: 'jfKfPfyJRdk', live: true, video: true },
    { id: 'aurora', name: 'Aurora Night', live: true, video: false },
    { id: 'espresso', name: 'Warm Espresso', live: false, video: false },
    { id: 'minimal', name: 'Minimal Light', live: false, video: false }
  ];

  const TIMER_SOUNDS = [
    { id: 'chime', name: 'Bell Chime' },
    { id: 'gong', name: 'Soft Gong' },
    { id: 'beep', name: 'Digital Beep' },
    { id: 'none', name: 'Silent (Mute)' }
  ];

  const DEFAULT_SETTINGS = {
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sound: 'chime',
    theme: 'v-lofi-desk',
    videoMuted: true
  };

  let storageKey = `${STORAGE_PREFIX}guest`;
  let state = null;
  let savedFeedback = '';

  // Timer runtime state
  let mode = 'focus'; // 'focus' | 'short' | 'long'
  let activeTargetId = null;
  let secondsLeft = 25 * 60;
  let totalSeconds = 25 * 60;
  let timerId = null;
  let isOverlayOpen = false;
  let statusBanner = '';
  let liveAnimFrame = null;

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

  function makeId() {
    return `tgt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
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

    const validTheme = TIMER_THEMES.some(t => t.id === saved?.settings?.theme) ? saved.settings.theme : DEFAULT_SETTINGS.theme;
    const validSound = TIMER_SOUNDS.some(s => s.id === saved?.settings?.sound) ? saved.settings.sound : DEFAULT_SETTINGS.sound;

    const settings = {
      shortBreakMinutes: clampInt(saved?.settings?.shortBreakMinutes, 1, 30, DEFAULT_SETTINGS.shortBreakMinutes),
      longBreakMinutes: clampInt(saved?.settings?.longBreakMinutes, 5, 60, DEFAULT_SETTINGS.longBreakMinutes),
      sound: validSound,
      theme: validTheme,
      videoMuted: saved?.settings?.videoMuted !== undefined ? Boolean(saved.settings.videoMuted) : true
    };

    const sameDay = saved?.date === today;
    const rawTargets = Array.isArray(saved?.targets) ? saved.targets : [];
    const targets = rawTargets.map(t => ({
      id: String(t.id || makeId()),
      title: String(t.title || 'Study Session').slice(0, 100),
      minutes: clampInt(t.minutes, 5, 180, 25),
      done: sameDay ? Boolean(t.done) : false
    }));

    const pomodorosDone = sameDay ? clampInt(saved?.pomodorosDone, 0, 99, 0) : 0;

    state = {
      date: today,
      settings,
      targets,
      pomodorosDone
    };

    if (!activeTargetId || !targets.some(t => t.id === activeTargetId)) {
      const firstPending = targets.find(t => !t.done) || targets[0] || null;
      activeTargetId = firstPending ? firstPending.id : null;
    }

    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota issues safely
    }
  }

  function getActiveTarget() {
    if (!state || !Array.isArray(state.targets) || state.targets.length === 0) return null;
    return state.targets.find(t => t.id === activeTargetId) || state.targets.find(t => !t.done) || state.targets[0];
  }

  function getModeMinutes(targetMode) {
    if (targetMode === 'short') return state.settings.shortBreakMinutes;
    if (targetMode === 'long') return state.settings.longBreakMinutes;
    const active = getActiveTarget();
    return active ? active.minutes : 25;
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

  function playTimerSound(soundId = state?.settings?.sound) {
    if (!soundId || soundId === 'none') return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      if (soundId === 'gong') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(196, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(130.81, ctx.currentTime + 1.4);
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 1.55);
        return;
      }

      if (soundId === 'beep') {
        [0, 0.22, 0.44].forEach(offset => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = 880;
          const start = ctx.currentTime + offset;
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.18);
        });
        return;
      }

      // Default: Bell Chime
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.42);
      });
    } catch (_) {
      // AudioContext may be blocked before user gesture
    }
  }

  function stopTimerInterval() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    document.title = DEFAULT_TITLE;
  }

  function requestDesktopFullscreen() {
    try {
      const el = document.documentElement;
      if (el && el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen().catch(() => {});
      }
    } catch (_) {
      // Ignore if fullscreen is unavailable
    }
  }

  function exitDesktopFullscreen() {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (_) {
      // Ignore
    }
  }

  function openOverlay() {
    isOverlayOpen = true;
    requestDesktopFullscreen();
    renderOverlay();
  }

  function closeOverlay() {
    isOverlayOpen = false;
    stopLiveScene();
    exitDesktopFullscreen();
    renderOverlay();
  }

  function stopLiveScene() {
    if (liveAnimFrame !== null) {
      cancelAnimationFrame(liveAnimFrame);
      liveAnimFrame = null;
    }
  }

  function startLiveScene(themeId) {
    stopLiveScene();
    const canvas = document.getElementById('dt-fs-live-canvas');
    if (!canvas) return;
    const isLive = TIMER_THEMES.some(t => t.id === themeId && t.live);
    if (!isLive) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    const particles = [];
    if (themeId === 'rainy') {
      for (let i = 0; i < 110; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          len: 12 + Math.random() * 18,
          speed: 7 + Math.random() * 7,
          alpha: 0.14 + Math.random() * 0.25
        });
      }
    } else if (themeId === 'aurora') {
      for (let i = 0; i < 85; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height * 0.75,
          r: 0.8 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          speed: 0.015 + Math.random() * 0.025
        });
      }
    } else {
      // golden or lofi floating motes / fireflies
      for (let i = 0; i < 45; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          r: 2 + Math.random() * 4.5,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.2 - Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    let t = 0;
    const tick = () => {
      if (!isOverlayOpen || !document.getElementById('dt-fs-live-canvas')) {
        stopLiveScene();
        return;
      }
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        resize();
      }
      t += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (themeId === 'rainy') {
        ctx.lineWidth = 1.2;
        for (const p of particles) {
          ctx.strokeStyle = `rgba(226, 232, 240, ${p.alpha})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 2.5, p.y + p.len);
          ctx.stroke();
          p.y += p.speed;
          p.x -= 0.7;
          if (p.y > canvas.height) {
            p.y = -p.len;
            p.x = Math.random() * (canvas.width + 60);
          }
        }
      } else if (themeId === 'aurora') {
        // Soft aurora ribbon glow + twinkling stars
        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height * 0.6);
        grad.addColorStop(0, `rgba(52, 211, 153, ${0.12 + 0.05 * Math.sin(t)})`);
        grad.addColorStop(0.5, `rgba(56, 189, 248, ${0.14 + 0.05 * Math.cos(t * 0.8)})`);
        grad.addColorStop(1, `rgba(167, 139, 250, ${0.12 + 0.05 * Math.sin(t * 1.2)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, canvas.height * 0.45);
        for (let x = 0; x <= canvas.width; x += 60) {
          const y = canvas.height * 0.28 + Math.sin(x * 0.004 + t) * 45 + Math.cos(x * 0.002 - t * 0.7) * 28;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(canvas.width, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        for (const p of particles) {
          p.phase += p.speed;
          const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
          ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const rgb = themeId === 'golden' ? '253, 224, 71' : '244, 180, 212';
        for (const p of particles) {
          p.x += p.vx + Math.sin(t + p.phase) * 0.2;
          p.y += p.vy;
          if (p.y < -10) {
            p.y = canvas.height + 10;
            p.x = Math.random() * canvas.width;
          }
          const alpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.5 + p.phase));
          ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      liveAnimFrame = requestAnimationFrame(tick);
    };

    liveAnimFrame = requestAnimationFrame(tick);
  }

  function setMode(nextMode, autoStart = false) {
    stopTimerInterval();
    mode = nextMode;
    totalSeconds = getModeMinutes(nextMode) * 60;
    secondsLeft = totalSeconds;
    if (autoStart) {
      startTimer(false);
    } else {
      renderAll();
    }
  }

  function completeCurrentSession(fromTimer = false) {
    stopTimerInterval();
    if (fromTimer) playTimerSound();

    if (mode === 'focus') {
      state.pomodorosDone += 1;
      const active = getActiveTarget();
      if (active) {
        active.done = true;
        const nextPending = state.targets.find(t => !t.done);
        if (nextPending) activeTargetId = nextPending.id;
      }
      saveState();

      const nextBreak = state.pomodorosDone % 4 === 0 ? 'long' : 'short';
      statusBanner = nextBreak === 'long'
        ? `Session complete! Enjoy a ${state.settings.longBreakMinutes}m long break.`
        : `Session complete! Take a ${state.settings.shortBreakMinutes}m short break.`;
      setMode(nextBreak, false);
    } else {
      statusBanner = 'Break complete! Ready for your next target.';
      setMode('focus', false);
    }
  }

  function startTimer(openFullscreen = true) {
    if (openFullscreen) {
      openOverlay();
    }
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

  function startTargetFocus(targetId) {
    const found = state.targets.find(t => t.id === targetId);
    if (found) {
      activeTargetId = found.id;
      stopTimerInterval();
      mode = 'focus';
      totalSeconds = found.minutes * 60;
      secondsLeft = totalSeconds;
    }
    startTimer(true);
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
    const formatted = formatClock(secondsLeft);
    const clockEl = document.getElementById('dt-pomo-clock');
    const fsClockEl = document.getElementById('dt-fs-clock');
    const dashClockEl = document.getElementById('dt-dash-live-clock');
    if (clockEl) clockEl.textContent = formatted;
    if (fsClockEl) fsClockEl.textContent = formatted;
    if (dashClockEl) dashClockEl.textContent = `${formatted} • ${getModeLabel(mode)}`;

    const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
    const elapsedRatio = 1 - ratio;

    const ringEl = document.getElementById('dt-pomo-ring-arc');
    if (ringEl) {
      const c = 2 * Math.PI * 46;
      ringEl.style.strokeDashoffset = (c * (1 - elapsedRatio)).toFixed(2);
    }

    const fsRingEl = document.getElementById('dt-fs-ring-arc');
    if (fsRingEl) {
      const cFs = 2 * Math.PI * 108;
      fsRingEl.style.strokeDashoffset = (cFs * (1 - elapsedRatio)).toFixed(2);
    }
  }

  function getTargetsStats() {
    const total = state.targets.length;
    const completed = state.targets.filter(t => t.done).length;
    const totalMinutes = state.targets.reduce((sum, t) => sum + t.minutes, 0);
    const doneMinutes = state.targets.filter(t => t.done).reduce((sum, t) => sum + t.minutes, 0);
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, totalMinutes, doneMinutes, pct };
  }

  // ── 1. Dashboard Summary Card (Read-only Target List) ────────
  function renderDashboardSummary() {
    const container = document.getElementById('card-daily-target-summary');
    if (!container || !state) return;

    const stats = getTargetsStats();
    const isRunning = timerId !== null;
    const active = getActiveTarget();

    if (stats.total === 0) {
      container.innerHTML = `
        <div class="dt-empty-summary">
          <div>
            <div class="dt-goal-note">No daily targets added yet for today.</div>
            <div class="dt-empty-sub">Add targets with allotted time and launch full-screen Pomodoro focus.</div>
          </div>
          <button type="button" class="sb-espresso-mini" data-go-tab="target">Add Targets →</button>
        </div>
      `;
      return;
    }

    const itemsHtml = state.targets.map(t => `
      <div class="dt-dash-target-item ${t.done ? 'is-done' : ''}">
        <span class="dt-dash-dot ${t.done ? 'done' : ''}" aria-hidden="true">${t.done ? '✓' : ''}</span>
        <span class="dt-dash-title">${escapeHtml(t.title)}</span>
        <span class="dt-time-pill">${t.minutes} min</span>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="dt-summary-strip" style="margin-bottom: 14px;">
        <div>
          <div class="dt-summary-kicker">Today's Allotted Time</div>
          <div class="dt-goal-note">${stats.completed} of ${stats.total} targets done · ${stats.doneMinutes} / ${stats.totalMinutes} min</div>
        </div>
        <div class="dt-summary-badges">
          <span class="dt-overall-pill">${stats.pct}% complete</span>
          <span class="dt-pomo-chip" id="dt-dash-live-clock">
            ${isRunning ? `${formatClock(secondsLeft)} • ${getModeLabel(mode)}` : (active ? `Next: ${escapeHtml(active.title)} (${active.minutes}m)` : `${state.pomodorosDone} Pomodoros`)}
          </span>
        </div>
      </div>

      <div class="sb-prog-track" style="margin-bottom: 14px;">
        <div class="sb-prog-fill" style="width: ${stats.pct}%;"></div>
      </div>

      <div class="dt-dash-target-list">${itemsHtml}</div>
    `;
  }

  // ── 2. Dedicated Daily Target Tab ────────────────────────────
  function renderTargetTab() {
    const root = document.getElementById('target-tab-root');
    if (!root || !state) return;

    const s = state.settings;
    const stats = getTargetsStats();
    const active = getActiveTarget();
    const isRunning = timerId !== null;

    const r = 46;
    const circumference = 2 * Math.PI * r;
    const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
    const dashOffset = (circumference * ratio).toFixed(2);

    const cycleCount = state.pomodorosDone % 4 === 0 && state.pomodorosDone > 0 ? 4 : (state.pomodorosDone % 4);
    const cycleDotsHtml = [1, 2, 3, 4].map(n => `
      <span class="dt-cycle-dot ${n <= cycleCount ? 'filled' : ''}" title="Pomodoro cycle ${n} of 4"></span>
    `).join('');

    const targetsHtml = state.targets.length > 0
      ? state.targets.map(t => {
          const isSelected = active && active.id === t.id;
          return `
            <div class="dt-target-item ${t.done ? 'is-done' : ''} ${isSelected ? 'is-selected' : ''}">
              <button type="button" class="dt-check-btn ${t.done ? 'checked' : ''}" data-dt-toggle="${escapeHtml(t.id)}" aria-label="Toggle target completion">
                ${t.done ? '✓' : ''}
              </button>
              <div class="dt-target-main" data-dt-select="${escapeHtml(t.id)}">
                <div class="dt-target-item-title">${escapeHtml(t.title)}</div>
                <div class="dt-target-item-meta">${t.minutes} min allotted${isSelected ? ' · Selected for focus' : ''}</div>
              </div>
              <div class="dt-target-item-actions">
                <button type="button" class="sb-espresso-mini dt-focus-btn" data-dt-focus="${escapeHtml(t.id)}">▶ Start Focusing</button>
                <button type="button" class="dt-del-btn" data-dt-del="${escapeHtml(t.id)}" aria-label="Delete target">✕</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="dt-empty-list">No targets yet. Add your first target below and allot focus time!</div>`;

    const themeOptionsHtml = TIMER_THEMES.map(th => `
      <button type="button" class="dt-theme-pill ${s.theme === th.id ? 'active' : ''}" data-dt-theme="${th.id}">
        <span class="dt-theme-swatch dt-swatch-${th.id}"></span>
        ${escapeHtml(th.name)}${th.video ? '<span class="dt-video-tag">VIDEO</span>' : (th.live ? '<span class="dt-live-tag">LIVE</span>' : '')}
      </button>
    `).join('');

    const soundOptionsHtml = TIMER_SOUNDS.map(snd => `
      <option value="${snd.id}" ${s.sound === snd.id ? 'selected' : ''}>${escapeHtml(snd.name)}</option>
    `).join('');

    const activeThemeObj = TIMER_THEMES.find(t => t.id === s.theme) || TIMER_THEMES[0];
    const previewBgStyle = activeThemeObj.video
      ? `style="background-image: linear-gradient(rgba(15, 12, 10, 0.58), rgba(15, 12, 10, 0.72)), url('https://i.ytimg.com/vi/${activeThemeObj.videoId}/hqdefault.jpg'); background-size: cover; background-position: center;"`
      : '';

    root.innerHTML = `
      <div class="dt-tab-stack">
        <!-- Card 1: Multiple Targets + Timer Preview -->
        <article class="sb-card">
          <div class="dt-layout">
            <!-- Left: Multi-Target Manager -->
            <div class="dt-targets-col">
              <div class="dt-summary-strip">
                <div>
                  <div class="dt-summary-kicker">Today's Targets (${stats.completed}/${stats.total})</div>
                  <div class="dt-goal-note">${stats.totalMinutes} min total allotted · ${stats.doneMinutes} min completed</div>
                </div>
                <span class="dt-overall-pill">${stats.pct}%</span>
              </div>

              <form id="dt-add-target-form" class="dt-add-form">
                <input type="text" id="dt-new-title" maxlength="100" placeholder="Add target (e.g. SQL Window Functions)" required>
                <div class="dt-mins-input-wrap">
                  <input type="number" id="dt-new-mins" min="5" max="180" value="25" required aria-label="Allotted minutes">
                  <span>min</span>
                </div>
                <button type="submit" class="sb-espresso-mini">+ Add</button>
              </form>

              <div class="dt-targets-list-scroll">
                ${targetsHtml}
              </div>
            </div>

            <!-- Right: Pomodoro Timer Preview -->
            <div class="dt-pomo-col ${activeThemeObj.video ? 'dt-theme-video' : `dt-theme-${escapeHtml(s.theme)}`}" ${previewBgStyle}>
              <div class="dt-pomo-modes" role="tablist" aria-label="Pomodoro mode">
                <button type="button" class="dt-mode-btn ${mode === 'focus' ? 'active' : ''}" data-dt-mode="focus">Focus (${active ? active.minutes : 25}m)</button>
                <button type="button" class="dt-mode-btn ${mode === 'short' ? 'active' : ''}" data-dt-mode="short">Short (${s.shortBreakMinutes}m)</button>
                <button type="button" class="dt-mode-btn ${mode === 'long' ? 'active' : ''}" data-dt-mode="long">Long (${s.longBreakMinutes}m)</button>
              </div>

              <div class="dt-active-target-tag">
                ${active ? `Focusing on: <strong>${escapeHtml(active.title)}</strong>` : 'General Focus Session'}
              </div>

              <div class="dt-pomo-ring-wrap">
                <svg class="dt-pomo-svg" viewBox="0 0 112 112" aria-hidden="true">
                  <circle class="dt-ring-bg" cx="56" cy="56" r="${r}" fill="none" stroke-width="8" />
                  <circle
                    id="dt-pomo-ring-arc"
                    class="dt-ring-fg"
                    cx="56" cy="56" r="${r}"
                    fill="none"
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
                <span class="dt-cycles-hint">${state.pomodorosDone} done today</span>
              </div>

              ${statusBanner ? `<div class="dt-pomo-status">${escapeHtml(statusBanner)}</div>` : ''}

              <div class="dt-pomo-controls">
                ${isRunning
                  ? '<button type="button" class="sb-espresso-mini" id="dt-pause-btn">Pause</button><button type="button" class="sb-outline-mini" id="dt-expand-btn">⛶ Fullscreen</button>'
                  : `<button type="button" class="sb-espresso-mini" id="dt-start-btn">${secondsLeft < totalSeconds ? 'Resume Focus' : 'Start Focusing'}</button>`
                }
                <button type="button" class="sb-outline-mini" id="dt-reset-btn">Reset</button>
              </div>
            </div>
          </div>
        </article>

        <!-- Card 2: Timer Theme, Sound & Break Preferences -->
        <article class="sb-card">
          <div class="sb-card-header-with-icon" style="margin-bottom: 14px;">
            <div class="sb-card-icon-badge" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.84 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.67 0-1.25.4-1.51 1z"/></svg>
            </div>
            <div>
              <h2 class="sb-card-title">Timer Theme, Sound &amp; Breaks</h2>
              <p class="sb-card-subtitle">Customize your full-screen focus mode theme, alert sound, and Pomodoro break durations</p>
            </div>
          </div>

          <div class="dt-prefs-grid">
            <div class="dt-pref-block">
              <div class="dt-pref-label">Timer Theme</div>
              <div class="dt-theme-picker">${themeOptionsHtml}</div>
            </div>

            <div class="dt-pref-block">
              <div class="dt-pref-label">Timer Completion Sound</div>
              <div class="dt-sound-row">
                <select id="dt-sound-select" class="dt-select">${soundOptionsHtml}</select>
                <button type="button" class="sb-outline-mini" id="dt-test-sound-btn">🔊 Test Sound</button>
              </div>
            </div>

            <form id="dt-breaks-form" class="dt-pref-block dt-breaks-row">
              <label class="dt-field">
                <span>Short Break (min)</span>
                <input type="number" id="dt-in-short-min" min="1" max="30" value="${s.shortBreakMinutes}" required>
              </label>
              <label class="dt-field">
                <span>Long Break (min)</span>
                <input type="number" id="dt-in-long-min" min="5" max="60" value="${s.longBreakMinutes}" required>
              </label>
              <button type="submit" class="sb-espresso-mini" style="align-self: flex-end;">Save Breaks</button>
              ${savedFeedback ? `<span class="dt-saved-msg">${escapeHtml(savedFeedback)}</span>` : ''}
            </form>
          </div>
        </article>
      </div>
    `;

    bindTabEvents();
  }

  // ── 3. Full-Desktop Focus Overlay ────────────────────────────
  function ensureOverlayContainer() {
    let el = document.getElementById('dt-focus-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dt-focus-overlay';
      el.className = 'dt-focus-overlay';
      el.style.display = 'none';
      document.body.appendChild(el);
    }
    return el;
  }

  function renderOverlay() {
    const overlay = ensureOverlayContainer();
    if (!isOverlayOpen || !state) {
      overlay.style.display = 'none';
      overlay.innerHTML = '';
      return;
    }

    const s = state.settings;
    const active = getActiveTarget();
    const isRunning = timerId !== null;

    const rFs = 108;
    const cFs = 2 * Math.PI * rFs;
    const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
    const dashOffset = (cFs * ratio).toFixed(2);

    const cycleCount = state.pomodorosDone % 4 === 0 && state.pomodorosDone > 0 ? 4 : (state.pomodorosDone % 4);
    const cycleDotsHtml = [1, 2, 3, 4].map(n => `
      <span class="dt-cycle-dot ${n <= cycleCount ? 'filled' : ''}"></span>
    `).join('');

    const themeButtons = TIMER_THEMES.map(th => `
      <button type="button" class="dt-fs-theme-btn ${s.theme === th.id ? 'active' : ''}" data-dt-theme="${th.id}" title="${escapeHtml(th.name)}">
        <span class="dt-theme-swatch dt-swatch-${th.id}"></span>
      </button>
    `).join('');

    const soundOptions = TIMER_SOUNDS.map(snd => `
      <option value="${snd.id}" ${s.sound === snd.id ? 'selected' : ''}>${escapeHtml(snd.name)}</option>
    `).join('');

    const activeThemeObj = TIMER_THEMES.find(t => t.id === s.theme) || TIMER_THEMES[0];
    const isVideoTheme = Boolean(activeThemeObj.video && activeThemeObj.videoId);
    const muteParam = s.videoMuted ? 1 : 0;
    const videoBgHtml = isVideoTheme
      ? `
        <div class="dt-fs-video-bg" aria-hidden="true">
          <iframe
            class="dt-fs-video-iframe"
            src="https://www.youtube.com/embed/${encodeURIComponent(activeThemeObj.videoId)}?autoplay=1&mute=${muteParam}&loop=1&playlist=${encodeURIComponent(activeThemeObj.videoId)}&controls=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3"
            title="${escapeHtml(activeThemeObj.name)}"
            allow="autoplay; encrypted-media"
            tabindex="-1"
          ></iframe>
          <div class="dt-fs-video-scrim"></div>
        </div>
      `
      : '<canvas id="dt-fs-live-canvas" class="dt-fs-canvas" aria-hidden="true"></canvas>';

    overlay.className = `dt-focus-overlay ${isVideoTheme ? 'dt-theme-video' : `dt-theme-${escapeHtml(s.theme)}`}`;
    overlay.style.display = 'flex';
    overlay.innerHTML = `
      ${videoBgHtml}
      <div class="dt-fs-topbar">
        <div class="dt-fs-brand">SkillBridge Focus Mode · ${escapeHtml(activeThemeObj.name)}</div>
        <div class="dt-fs-tools">
          <div class="dt-fs-themes" aria-label="Timer theme">${themeButtons}</div>
          ${isVideoTheme ? `<button type="button" class="dt-fs-exit-btn" id="dt-fs-mute-btn">${s.videoMuted ? '🔇 Unmute Loop' : '🔊 Mute Loop'}</button>` : ''}
          <select id="dt-fs-sound-select" class="dt-fs-select" aria-label="Timer sound">${soundOptions}</select>
          <button type="button" class="dt-fs-exit-btn" id="dt-fs-exit-btn">✕ Exit Fullscreen</button>
        </div>
      </div>

      <div class="dt-fs-center">
        <div class="dt-pomo-modes">
          <button type="button" class="dt-mode-btn ${mode === 'focus' ? 'active' : ''}" data-dt-mode="focus">Focus</button>
          <button type="button" class="dt-mode-btn ${mode === 'short' ? 'active' : ''}" data-dt-mode="short">Short Break</button>
          <button type="button" class="dt-mode-btn ${mode === 'long' ? 'active' : ''}" data-dt-mode="long">Long Break</button>
        </div>

        <h1 class="dt-fs-target-title">
          ${active ? escapeHtml(active.title) : 'Deep Focus Session'}
        </h1>
        <p class="dt-fs-target-sub">
          ${active ? `Allotted time: ${active.minutes} min` : 'Stay locked in until the timer completes'}
        </p>

        <div class="dt-fs-ring-wrap">
          <svg class="dt-fs-svg" viewBox="0 0 248 248" aria-hidden="true">
            <circle class="dt-ring-bg" cx="124" cy="124" r="${rFs}" fill="none" stroke-width="11" />
            <circle
              id="dt-fs-ring-arc"
              class="dt-ring-fg"
              cx="124" cy="124" r="${rFs}"
              fill="none"
              stroke-width="11"
              stroke-linecap="round"
              stroke-dasharray="${cFs.toFixed(2)}"
              stroke-dashoffset="${dashOffset}"
              transform="rotate(-90 124 124)"
            />
          </svg>
          <div class="dt-fs-clock-wrap">
            <div class="dt-fs-clock" id="dt-fs-clock">${formatClock(secondsLeft)}</div>
            <div class="dt-fs-phase">${getModeLabel(mode)}</div>
          </div>
        </div>

        <div class="dt-pomo-cycles">
          <span class="dt-cycles-label">Pomodoro Cycle</span>
          <div class="dt-cycle-dots">${cycleDotsHtml}</div>
          <span class="dt-cycles-hint">${state.pomodorosDone} completed today</span>
        </div>

        ${statusBanner ? `<div class="dt-pomo-status">${escapeHtml(statusBanner)}</div>` : ''}

        <div class="dt-fs-controls">
          ${isRunning
            ? '<button type="button" class="dt-fs-primary-btn" id="dt-fs-pause-btn">Pause</button>'
            : '<button type="button" class="dt-fs-primary-btn" id="dt-fs-start-btn">Resume</button>'
          }
          <button type="button" class="dt-fs-sec-btn" id="dt-fs-reset-btn">Reset</button>
          <button type="button" class="dt-fs-sec-btn" id="dt-fs-done-btn">Complete ✓</button>
        </div>
      </div>
    `;

    bindOverlayEvents();
    startLiveScene(s.theme);
  }

  function renderAll() {
    renderDashboardSummary();
    renderTargetTab();
    if (isOverlayOpen) renderOverlay();
  }

  function bindTabEvents() {
    const addForm = document.getElementById('dt-add-target-form');
    if (addForm) {
      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const titleInput = document.getElementById('dt-new-title');
        const minsInput = document.getElementById('dt-new-mins');
        const title = String(titleInput?.value || '').trim().slice(0, 100);
        const minutes = clampInt(minsInput?.value, 5, 180, 25);
        if (!title) return;
        const newTarget = { id: makeId(), title, minutes, done: false };
        state.targets.push(newTarget);
        activeTargetId = newTarget.id;
        saveState();
        if (timerId === null && mode === 'focus') {
          totalSeconds = newTarget.minutes * 60;
          secondsLeft = totalSeconds;
        }
        renderAll();
      });
    }

    document.querySelectorAll('#target-tab-root [data-dt-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-dt-toggle');
        const target = state.targets.find(t => t.id === id);
        if (target) {
          target.done = !target.done;
          saveState();
          renderAll();
        }
      });
    });

    document.querySelectorAll('#target-tab-root [data-dt-select]').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-dt-select');
        const target = state.targets.find(t => t.id === id);
        if (target) {
          activeTargetId = target.id;
          if (timerId === null && mode === 'focus') {
            totalSeconds = target.minutes * 60;
            secondsLeft = totalSeconds;
          }
          renderAll();
        }
      });
    });

    document.querySelectorAll('#target-tab-root [data-dt-focus]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-dt-focus');
        startTargetFocus(id);
      });
    });

    document.querySelectorAll('#target-tab-root [data-dt-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-dt-del');
        state.targets = state.targets.filter(t => t.id !== id);
        if (activeTargetId === id) {
          const next = state.targets.find(t => !t.done) || state.targets[0] || null;
          activeTargetId = next ? next.id : null;
          if (timerId === null && mode === 'focus') {
            totalSeconds = getModeMinutes('focus') * 60;
            secondsLeft = totalSeconds;
          }
        }
        saveState();
        renderAll();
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

    document.querySelectorAll('#target-tab-root [data-dt-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-dt-theme');
        if (TIMER_THEMES.some(t => t.id === theme)) {
          state.settings.theme = theme;
          saveState();
          renderAll();
        }
      });
    });

    const soundSel = document.getElementById('dt-sound-select');
    if (soundSel) {
      soundSel.addEventListener('change', () => {
        state.settings.sound = soundSel.value;
        saveState();
        playTimerSound(soundSel.value);
      });
    }

    document.getElementById('dt-test-sound-btn')?.addEventListener('click', () => {
      playTimerSound(state.settings.sound);
    });

    const breaksForm = document.getElementById('dt-breaks-form');
    if (breaksForm) {
      breaksForm.addEventListener('submit', (e) => {
        e.preventDefault();
        state.settings.shortBreakMinutes = clampInt(document.getElementById('dt-in-short-min')?.value, 1, 30, 5);
        state.settings.longBreakMinutes = clampInt(document.getElementById('dt-in-long-min')?.value, 5, 60, 15);
        saveState();
        savedFeedback = 'Saved!';
        if (timerId === null && mode !== 'focus') {
          totalSeconds = getModeMinutes(mode) * 60;
          secondsLeft = totalSeconds;
        }
        renderAll();
        setTimeout(() => {
          savedFeedback = '';
          renderTargetTab();
        }, 2000);
      });
    }

    document.getElementById('dt-start-btn')?.addEventListener('click', () => startTimer(true));
    document.getElementById('dt-pause-btn')?.addEventListener('click', pauseTimer);
    document.getElementById('dt-expand-btn')?.addEventListener('click', openOverlay);
    document.getElementById('dt-reset-btn')?.addEventListener('click', resetTimer);
  }

  function bindOverlayEvents() {
    document.getElementById('dt-fs-exit-btn')?.addEventListener('click', closeOverlay);
    document.getElementById('dt-fs-mute-btn')?.addEventListener('click', () => {
      state.settings.videoMuted = !state.settings.videoMuted;
      saveState();
      renderOverlay();
    });
    document.getElementById('dt-fs-start-btn')?.addEventListener('click', () => startTimer(false));
    document.getElementById('dt-fs-pause-btn')?.addEventListener('click', pauseTimer);
    document.getElementById('dt-fs-reset-btn')?.addEventListener('click', resetTimer);
    document.getElementById('dt-fs-done-btn')?.addEventListener('click', () => completeCurrentSession(false));

    document.querySelectorAll('#dt-focus-overlay [data-dt-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-dt-mode');
        if (nextMode === 'focus' || nextMode === 'short' || nextMode === 'long') {
          statusBanner = '';
          setMode(nextMode, false);
        }
      });
    });

    document.querySelectorAll('#dt-focus-overlay [data-dt-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-dt-theme');
        if (TIMER_THEMES.some(t => t.id === theme)) {
          state.settings.theme = theme;
          saveState();
          renderAll();
        }
      });
    });

    const fsSound = document.getElementById('dt-fs-sound-select');
    if (fsSound) {
      fsSound.addEventListener('change', () => {
        state.settings.sound = fsSound.value;
        saveState();
        playTimerSound(fsSound.value);
        renderTargetTab();
      });
    }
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
