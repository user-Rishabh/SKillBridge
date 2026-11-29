/**
 * SkillBridge — Stage 2: TCS NQT Foundation Practice Test UI
 * Handles Start screen, timed section runner, autosave, refresh recovery, and Result/Review.
 */

(function () {
  let state = {
    sb: null,
    journeyData: null,
    onRefreshJourney: null,
    onBackToJourney: null,
    // Active runner state
    mode: 'intro', // 'intro' | 'running' | 'review'
    attemptId: null,
    sectionId: '',
    sectionTitle: '',
    sectionIndex: 0,
    totalSections: 3,
    sectionEndsAtMs: 0,
    serverOffsetMs: 0,
    questions: [],
    answersByQid: {}, // { [qid]: { selected_option, marked_for_review } }
    currentIdx: 0,
    timerInterval: null,
    autoAdvancing: false,
    saveStatus: 'Saved', // 'Saved' | 'Saving...' | 'Error'
    errorMsg: '',
    confirmSubmitOpen: false,
    paletteMobileOpen: false,
    reviewData: null
  };

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clearTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function setFullscreenMode(active) {
    if (document.body) {
      document.body.classList.toggle('fn-fullscreen-active', Boolean(active));
    }
  }

  async function getAccessToken() {
    if (!state.sb) return '';
    const { data } = await state.sb.auth.getSession();
    return data?.session?.access_token || '';
  }

  function formatDuration(totalSeconds) {
    const secs = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatTimeUsed(totalSeconds) {
    const secs = Math.max(0, Math.floor(totalSeconds || 0));
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    if (mins === 0) return `${rem}s`;
    return `${mins}m ${rem}s`;
  }

  function getContainer() {
    return document.getElementById('pl-foundation-root');
  }

  function renderIntro() {
    clearTimer();
    setFullscreenMode(false);
    state.mode = 'intro';
    const root = getContainer();
    if (!root) return;

    const stages = state.journeyData?.config?.stages || [];
    const foundationCfg = stages.find(s => s.id === 'foundation') || {};
    const sections = foundationCfg.sections || [];
    const pastResults = (state.journeyData?.results || []).filter(r => r.stage === 'foundation');
    const overallCutoff = Number(foundationCfg.pass_threshold ?? 60);
    const sectionCutoff = Number(foundationCfg.section_pass_threshold ?? 50);

    const sectionsListHtml = sections.map(s => `
      <div class="fn-intro-sec-row">
        <strong>${escapeHtml(s.title)}</strong>
        <span class="sb-pill sb-pill-peach">${escapeHtml(s.duration_minutes)} min · up to ${escapeHtml(s.question_count)} questions</span>
      </div>
    `).join('');

    const historyHtml = pastResults.length > 0 ? `
      <article class="sb-card" style="margin-top: 16px;">
        <h3 class="pl-subhead" style="margin-bottom: 10px;">Past Foundation attempts</h3>
        <div class="pl-history-list">
          ${pastResults.map(r => {
            const dt = new Date(r.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            const attemptId = r.details?.foundation_attempt_id || '';
            return `
              <div class="pl-history-item" style="cursor: default;">
                <span>Attempt #${r.attempt_no} · ${escapeHtml(dt)}</span>
                <div class="ts-btn-row">
                  <span class="sb-pill ${r.passed ? 'sb-pill-lime' : 'sb-pill-amber'}">${r.score}% · ${r.passed ? 'Passed' : 'Not yet'}</span>
                  ${attemptId ? `<button type="button" class="nt-nav-btn fn-open-review-btn" data-attempt-id="${escapeHtml(attemptId)}">Review</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    ` : '';

    root.innerHTML = `
      <article class="sb-card">
        <span class="sb-pill sb-pill-peach">Stage 2 · NQT Pattern Simulation</span>
        <h2 class="sb-card-title" style="margin-top: 10px;">NQT Foundation Practice Test</h2>
        <p class="sb-card-subtitle">Simulates TCS's published 3-section Foundation pattern. SkillBridge practice cutoffs: overall ≥ ${overallCutoff}% and every section ≥ ${sectionCutoff}%.</p>

        <div class="fn-intro-sections">${sectionsListHtml}</div>

        <ul class="pl-bullet-list" style="margin-top: 14px;">
          <li>Sections are taken in order and timed individually (25 minutes each).</li>
          <li>Once a section is submitted or its timer ends, you cannot go back to it.</li>
          <li>No negative marking in this practice test.</li>
          <li>Your answers autosave immediately, and the timer continues if you refresh.</li>
        </ul>

        ${state.errorMsg ? `<div class="pl-error-banner" role="alert">${escapeHtml(state.errorMsg)}</div>` : ''}

        <div class="ts-btn-row" style="margin-top: 18px;">
          <button type="button" class="sb-btn" id="fn-start-btn">Start / Resume Foundation Test →</button>
          <button type="button" class="nt-nav-btn" id="fn-back-journey-btn">← Back to journey</button>
        </div>

        <div class="pl-practice-disclaimer">
          SkillBridge practice cutoffs, not TCS's own.
        </div>
      </article>
      ${historyHtml}
    `;

    document.getElementById('fn-start-btn')?.addEventListener('click', startOrResumeTest);
    document.getElementById('fn-back-journey-btn')?.addEventListener('click', () => {
      if (typeof state.onBackToJourney === 'function') state.onBackToJourney();
    });

    root.querySelectorAll('.fn-open-review-btn').forEach(btn => {
      btn.addEventListener('click', () => loadReview(btn.dataset.attemptId));
    });
  }

  async function startOrResumeTest() {
    const root = getContainer();
    if (root) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-skeleton sb-skel-title"></div>
          <div class="sb-skeleton sb-skel-box" style="height: 180px; margin-top: 12px;"></div>
          <p class="sb-greeting-sub" style="margin-top: 12px;">Preparing your Foundation test...</p>
        </article>
      `;
    }

    try {
      const token = await getAccessToken();
      const res = await fetch('/api/foundation/start', {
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
          throw new Error('API route /api/foundation/start was not found (404). Please restart "npm run dev" and try again.');
        }
        throw new Error(payload.error || `Could not start Foundation test (HTTP ${res.status}).`);
      }

      if (payload.status === 'submitted') {
        if (typeof state.onRefreshJourney === 'function') await state.onRefreshJourney();
        await loadReview(payload.attempt_id);
        return;
      }

      applyInProgressPayload(payload);
    } catch (err) {
      state.errorMsg = err.message || 'Could not start Foundation test.';
      renderIntro();
    }
  }

  function applyInProgressPayload(payload) {
    state.mode = 'running';
    setFullscreenMode(true);
    state.attemptId = payload.attempt_id;
    state.sectionId = payload.current_section;
    state.sectionTitle = payload.section_title;
    state.sectionIndex = Number(payload.section_index || 0);
    state.totalSections = Number(payload.total_sections || 3);
    state.sectionEndsAtMs = new Date(payload.section_ends_at).getTime();
    state.serverOffsetMs = new Date(payload.server_now).getTime() - Date.now();
    state.questions = Array.isArray(payload.questions) ? payload.questions : [];
    state.currentIdx = 0;
    state.autoAdvancing = false;
    state.confirmSubmitOpen = false;
    state.errorMsg = '';
    state.saveStatus = 'Saved';

    const map = {};
    (payload.answers || []).forEach(a => {
      map[a.question_id] = {
        selected_option: a.selected_option,
        marked_for_review: Boolean(a.marked_for_review)
      };
    });
    state.answersByQid = map;

    if (state.questions.length === 0) {
      state.errorMsg = 'No questions found in this section bank.';
      renderIntro();
      return;
    }

    startTimerLoop();
    renderRunning();
  }

  function getRemainingSeconds() {
    const approxServerNow = Date.now() + state.serverOffsetMs;
    return Math.max(0, Math.ceil((state.sectionEndsAtMs - approxServerNow) / 1000));
  }

  function startTimerLoop() {
    clearTimer();
    const tick = () => {
      const rem = getRemainingSeconds();
      const timerEl = document.getElementById('fn-timer-badge');
      if (timerEl) {
        timerEl.textContent = formatDuration(rem);
        timerEl.classList.remove('fn-timer-amber', 'fn-timer-red');
        if (rem <= 60) {
          timerEl.classList.add('fn-timer-red');
        } else if (rem <= 300) {
          timerEl.classList.add('fn-timer-amber');
        }
      }
      if (rem <= 0 && !state.autoAdvancing) {
        state.autoAdvancing = true;
        clearTimer();
        advanceSection();
      }
    };
    tick();
    state.timerInterval = setInterval(tick, 1000);
  }

  async function saveCurrentAnswer(qid, selectedOption, markedForReview) {
    state.answersByQid[qid] = {
      selected_option: selectedOption,
      marked_for_review: Boolean(markedForReview)
    };
    state.saveStatus = 'Saving...';
    state.errorMsg = '';
    updateSaveBadge();
    renderPaletteOnly();

    try {
      const token = await getAccessToken();
      const res = await fetch('/api/foundation/answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          attemptId: state.attemptId,
          questionId: qid,
          section: state.sectionId,
          selectedOption,
          markedForReview: Boolean(markedForReview)
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (res.status === 409 && payload.expired) {
        if (!state.autoAdvancing) {
          state.autoAdvancing = true;
          clearTimer();
          await advanceSection();
        }
        return;
      }
      if (!res.ok) {
        throw new Error(payload.error || 'Could not save answer.');
      }
      state.saveStatus = 'Saved';
    } catch (err) {
      state.saveStatus = 'Error';
      state.errorMsg = `Save failed: ${err.message}. Check your connection and click an option again.`;
      renderRunning();
      return;
    }
    updateSaveBadge();
  }

  function updateSaveBadge() {
    const el = document.getElementById('fn-save-status');
    if (!el) return;
    el.textContent = state.saveStatus;
    el.className = `sb-pill ${state.saveStatus === 'Error' ? 'sb-pill-amber' : 'sb-pill-lime'}`;
  }

  async function advanceSection() {
    const root = getContainer();
    if (root) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-skeleton sb-skel-title"></div>
          <div class="sb-skeleton sb-skel-box" style="height: 160px; margin-top: 12px;"></div>
          <p class="sb-greeting-sub" style="margin-top: 12px;">
            ${state.sectionIndex < state.totalSections - 1 ? 'Submitting section and loading next section...' : 'Submitting and scoring your Foundation test...'}
          </p>
        </article>
      `;
    }
    clearTimer();

    try {
      const token = await getAccessToken();
      const res = await fetch('/api/foundation/advance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          attemptId: state.attemptId,
          expectedSection: state.sectionId,
          companySlug: 'tcs',
          track: 'ninja'
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Could not submit section.');
      }

      if (payload.status === 'submitted') {
        if (typeof state.onRefreshJourney === 'function') await state.onRefreshJourney();
        await loadReview(payload.attempt_id);
        return;
      }

      applyInProgressPayload(payload);
    } catch (err) {
      state.autoAdvancing = false;
      state.errorMsg = err.message || 'Could not submit section.';
      startTimerLoop();
      renderRunning();
    }
  }

  function renderPaletteButtonsHtml() {
    return state.questions.map((q, idx) => {
      const ans = state.answersByQid[q.id];
      const hasAns = ans && ans.selected_option !== null && ans.selected_option !== undefined;
      const marked = Boolean(ans?.marked_for_review);
      const isCurrent = idx === state.currentIdx;

      const classes = ['fn-pal-btn'];
      if (hasAns) classes.push('answered');
      if (marked) classes.push('marked');
      if (isCurrent) classes.push('current');

      return `<button type="button" class="${classes.join(' ')}" data-q-idx="${idx}" aria-label="Question ${idx + 1}">${idx + 1}</button>`;
    }).join('');
  }

  function renderPaletteOnly() {
    const grid = document.getElementById('fn-palette-grid');
    if (!grid) return;
    grid.innerHTML = renderPaletteButtonsHtml();
    grid.querySelectorAll('.fn-pal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.currentIdx = Number(btn.dataset.qIdx);
        state.confirmSubmitOpen = false;
        renderRunning();
      });
    });
  }

  function renderRunning() {
    const root = getContainer();
    if (!root || state.questions.length === 0) return;

    const q = state.questions[state.currentIdx];
    const ans = state.answersByQid[q.id] || { selected_option: null, marked_for_review: false };
    const selectedOpt = ans.selected_option !== null && ans.selected_option !== undefined ? Number(ans.selected_option) : null;
    const isMarked = Boolean(ans.marked_for_review);

    const unansweredCount = state.questions.filter(item => {
      const a = state.answersByQid[item.id];
      return !a || a.selected_option === null || a.selected_option === undefined;
    }).length;

    const rem = getRemainingSeconds();
    const timerClass = rem <= 60 ? 'fn-timer-red' : (rem <= 300 ? 'fn-timer-amber' : '');

    const optionsHtml = (q.options || []).map((opt, idx) => `
      <label class="fn-option-row ${selectedOpt === idx ? 'selected' : ''}">
        <input type="radio" name="fn-option" value="${idx}" ${selectedOpt === idx ? 'checked' : ''}>
        <span class="fn-option-letter">${String.fromCharCode(65 + idx)}</span>
        <span class="fn-option-text">${escapeHtml(opt)}</span>
      </label>
    `).join('');

    const passageHtml = q.passage ? `
      <div class="fn-passage-box">
        <div class="fn-passage-label">Reading Passage</div>
        <p class="fn-passage-text">${escapeHtml(q.passage)}</p>
      </div>
    ` : '';

    const confirmHtml = state.confirmSubmitOpen ? `
      <div class="fn-confirm-box" role="alertdialog">
        <p style="margin: 0 0 10px;">
          <strong>Submit ${escapeHtml(state.sectionTitle)}?</strong><br>
          You have <strong>${unansweredCount}</strong> unanswered ${unansweredCount === 1 ? 'question' : 'questions'}. Once submitted, you cannot return to this section.
        </p>
        <div class="ts-btn-row">
          <button type="button" class="sb-btn" id="fn-confirm-submit-btn">Confirm submit section</button>
          <button type="button" class="nt-nav-btn" id="fn-cancel-submit-btn">Keep working</button>
        </div>
      </div>
    ` : '';

    root.innerHTML = `
      <article class="sb-card fn-topbar-card">
        <div class="fn-topbar-left">
          <span class="sb-pill sb-pill-purple">Section ${state.sectionIndex + 1} of ${state.totalSections}</span>
          <h2 class="fn-section-title">${escapeHtml(state.sectionTitle)}</h2>
        </div>
        <div class="fn-topbar-right">
          <span id="fn-save-status" class="sb-pill ${state.saveStatus === 'Error' ? 'sb-pill-amber' : 'sb-pill-lime'}">${escapeHtml(state.saveStatus)}</span>
          <span id="fn-timer-badge" class="fn-timer-pill ${timerClass}">${formatDuration(rem)}</span>
        </div>
      </article>

      <div class="fn-runner-layout">
        <article class="sb-card fn-question-card">
          <div class="fn-q-meta">
            <span class="fn-q-num">Question ${state.currentIdx + 1} of ${state.questions.length}</span>
            <div class="ts-btn-row">
              <span class="sb-pill sb-pill-peach">${escapeHtml(q.topic)}</span>
              ${isMarked ? `<span class="sb-pill sb-pill-amber">Marked for review</span>` : ''}
            </div>
          </div>

          ${state.errorMsg ? `<div class="pl-error-banner" role="alert">${escapeHtml(state.errorMsg)}</div>` : ''}

          <div class="fn-q-content ${q.passage ? 'has-passage' : ''}">
            ${passageHtml}
            <div class="fn-q-main">
              <div class="fn-q-text">${escapeHtml(q.question).replace(/\n/g, '<br>')}</div>
              <div class="fn-options-list">${optionsHtml}</div>
            </div>
          </div>

          ${confirmHtml}

          <div class="fn-controls-row">
            <div class="ts-btn-row">
              <button type="button" class="nt-nav-btn" id="fn-prev-btn" ${state.currentIdx === 0 ? 'disabled' : ''}>← Previous</button>
              <button type="button" class="nt-nav-btn" id="fn-next-btn" ${state.currentIdx >= state.questions.length - 1 ? 'disabled' : ''}>Next →</button>
              <button type="button" class="nt-nav-btn" id="fn-mark-btn">${isMarked ? 'Unmark review' : 'Mark for review'}</button>
              <button type="button" class="nt-nav-btn" id="fn-clear-btn" ${selectedOpt === null ? 'disabled' : ''}>Clear answer</button>
            </div>
            <button type="button" class="sb-btn" id="fn-open-submit-btn">
              ${state.sectionIndex < state.totalSections - 1 ? 'Submit section →' : 'Submit test →'}
            </button>
          </div>
        </article>

        <aside class="sb-card fn-palette-card">
          <div class="fn-palette-head">
            <h3 class="pl-subhead">Question palette</h3>
            <span class="sb-card-subtitle">${state.questions.length - unansweredCount}/${state.questions.length} answered</span>
          </div>
          <div id="fn-palette-grid" class="fn-palette-grid">${renderPaletteButtonsHtml()}</div>
          <div class="fn-palette-legend">
            <span><i class="fn-dot answered"></i> Answered</span>
            <span><i class="fn-dot"></i> Unanswered</span>
            <span><i class="fn-dot marked"></i> Marked</span>
          </div>
        </aside>
      </div>
    `;

    root.querySelectorAll('input[name="fn-option"]').forEach(radio => {
      radio.addEventListener('change', () => {
        const val = Number(radio.value);
        root.querySelectorAll('.fn-option-row').forEach((row, idx) => {
          row.classList.toggle('selected', idx === val);
        });
        document.getElementById('fn-clear-btn').disabled = false;
        saveCurrentAnswer(q.id, val, isMarked);
      });
    });

    document.getElementById('fn-prev-btn')?.addEventListener('click', () => {
      if (state.currentIdx > 0) {
        state.currentIdx -= 1;
        state.confirmSubmitOpen = false;
        renderRunning();
      }
    });

    document.getElementById('fn-next-btn')?.addEventListener('click', () => {
      if (state.currentIdx < state.questions.length - 1) {
        state.currentIdx += 1;
        state.confirmSubmitOpen = false;
        renderRunning();
      }
    });

    document.getElementById('fn-mark-btn')?.addEventListener('click', async () => {
      await saveCurrentAnswer(q.id, selectedOpt, !isMarked);
      renderRunning();
    });

    document.getElementById('fn-clear-btn')?.addEventListener('click', async () => {
      await saveCurrentAnswer(q.id, null, isMarked);
      renderRunning();
    });

    document.getElementById('fn-open-submit-btn')?.addEventListener('click', () => {
      state.confirmSubmitOpen = true;
      renderRunning();
    });

    document.getElementById('fn-cancel-submit-btn')?.addEventListener('click', () => {
      state.confirmSubmitOpen = false;
      renderRunning();
    });

    document.getElementById('fn-confirm-submit-btn')?.addEventListener('click', () => {
      if (!state.autoAdvancing) {
        state.autoAdvancing = true;
        advanceSection();
      }
    });

    root.querySelectorAll('.fn-pal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.currentIdx = Number(btn.dataset.qIdx);
        state.confirmSubmitOpen = false;
        renderRunning();
      });
    });
  }

  async function loadReview(attemptId) {
    clearTimer();
    const root = getContainer();
    if (root) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-skeleton sb-skel-title"></div>
          <div class="sb-skeleton sb-skel-box" style="height: 180px; margin-top: 12px;"></div>
          <p class="sb-greeting-sub" style="margin-top: 12px;">Loading your Foundation test results...</p>
        </article>
      `;
    }

    try {
      const token = await getAccessToken();
      const res = await fetch(`/api/foundation/review?attemptId=${encodeURIComponent(attemptId)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Could not load test review.');
      }
      state.reviewData = payload;
      state.mode = 'review';
      renderReview();
    } catch (err) {
      state.errorMsg = err.message || 'Could not load test review.';
      renderIntro();
    }
  }

  function renderReview() {
    setFullscreenMode(false);
    const root = getContainer();
    if (!root || !state.reviewData) return;

    const { summary, reviewSections } = state.reviewData;

    const secCardsHtml = (summary.sections || []).map(sec => `
      <div class="pl-cat-row">
        <div class="pl-cat-head">
          <span>${escapeHtml(sec.title)}</span>
          <span>${sec.correct} / ${sec.total} (${sec.percentage}%)</span>
        </div>
        <div class="pl-cat-bar-bg">
          <div class="pl-cat-bar-fill" style="width: ${sec.percentage}%;"></div>
        </div>
      </div>
    `).join('');

    const topicRowsHtml = (summary.topicBreakdown || []).map(t => `
      <div class="fn-topic-fact">
        <span>${escapeHtml(t.topic)} <small style="color: var(--text-muted);">(${escapeHtml(t.section)})</small></span>
        <strong>${t.correct} of ${t.total} correct</strong>
      </div>
    `).join('');

    const reviewHtml = (reviewSections || []).map(sec => `
      <div class="fn-review-sec-group">
        <h3 class="pl-subhead" style="margin: 18px 0 10px;">${escapeHtml(sec.title)}</h3>
        ${sec.questions.map((q, idx) => {
          const userAnsText = q.selected_option !== null ? q.options[q.selected_option] : 'Not answered';
          const correctAnsText = q.options[q.correct_index];
          return `
            <div class="fn-review-item">
              <div class="fn-q-meta">
                <span class="fn-q-num">Q${idx + 1} · ${escapeHtml(q.topic)}</span>
                <span class="sb-pill ${q.is_correct ? 'sb-pill-lime' : 'sb-pill-amber'}">${q.is_correct ? 'Correct' : 'Incorrect'}</span>
              </div>
              ${q.passage ? `<div class="fn-passage-box" style="margin: 8px 0;"><p class="fn-passage-text">${escapeHtml(q.passage)}</p></div>` : ''}
              <p class="fn-review-q">${escapeHtml(q.question).replace(/\n/g, '<br>')}</p>
              <div class="fn-review-ans">
                <span><strong>Your answer:</strong> ${escapeHtml(userAnsText)}</span>
                <span><strong>Correct answer:</strong> ${escapeHtml(correctAnsText)}</span>
              </div>
              <p class="fn-review-exp">${escapeHtml(q.explanation || '')}</p>
            </div>
          `;
        }).join('')}
      </div>
    `).join('');

    root.innerHTML = `
      <article class="sb-card">
        <div class="pl-result-summary">
          <div class="fn-big-score-box ${summary.passed ? 'passed' : ''}">
            <strong>${summary.overallPercentage}%</strong>
            <span>${summary.overallCorrect} of ${summary.overallTotal}</span>
          </div>
          <div class="pl-result-meta">
            <span class="sb-pill ${summary.passed ? 'sb-pill-lime' : 'sb-pill-amber'}">
              ${summary.passed ? 'Passed this stage' : 'Not yet'}
            </span>
            <h2 class="sb-card-title" style="margin: 8px 0 4px;">Foundation Practice Result</h2>
            <p class="sb-card-subtitle" style="margin: 0;">
              Time used: ${formatTimeUsed(summary.timeUsedSeconds)} · Practice cutoffs: ${summary.overallCutoff}% overall, ${summary.sectionCutoff}% per section
            </p>
            <div class="ts-btn-row" style="margin-top: 12px;">
              <button type="button" class="sb-btn" id="fn-retake-btn">Retake with new questions</button>
              <button type="button" class="nt-nav-btn" id="fn-result-back-btn">Back to journey</button>
            </div>
          </div>
        </div>

        <div class="pl-categories-wrap">
          <h3 class="pl-subhead">Section scores</h3>
          ${secCardsHtml}
        </div>

        <div class="pl-categories-wrap">
          <h3 class="pl-subhead">Topic-wise breakdown</h3>
          <div class="fn-topic-grid">${topicRowsHtml}</div>
        </div>

        <div class="pl-practice-disclaimer">
          SkillBridge practice cutoffs, not TCS's own.
        </div>
      </article>

      <article class="sb-card" style="margin-top: 16px;">
        <h2 class="sb-card-title">Answer review &amp; explanations</h2>
        ${reviewHtml}
      </article>
    `;

    document.getElementById('fn-retake-btn')?.addEventListener('click', startOrResumeTest);
    document.getElementById('fn-result-back-btn')?.addEventListener('click', () => {
      if (typeof state.onBackToJourney === 'function') state.onBackToJourney();
    });
  }

  function mount({ sb, journeyData, onRefreshJourney, onBackToJourney }) {
    clearTimer();
    state.sb = sb;
    state.journeyData = journeyData;
    state.onRefreshJourney = onRefreshJourney;
    state.onBackToJourney = onBackToJourney;
    state.errorMsg = '';
    renderIntro();
  }

  function unmount() {
    clearTimer();
    setFullscreenMode(false);
  }

  window.FoundationTest = {
    mount,
    unmount
  };
})();
