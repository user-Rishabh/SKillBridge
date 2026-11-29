/**
 * SkillBridge — Placement Tab & TCS Ninja Practice Journey (Stage 1: Resume Analysis)
 * Routes: /placement, /placement/:slug, /placement/tcs/journey
 */

(function () {
  const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB

  let state = {
    sb: null,
    user: null,
    companies: [],
    activeSlug: '',
    journeyMode: false,
    journeyData: null, // { journey, config, results, has_resume_profile }
    selectedStageId: 'resume',
    selectedAttemptNo: null,
    showUploadForm: false,
    selectedFile: null,
    consentChecked: false,
    isAnalyzing: false,
    errorMsg: '',
    onNavigateUrl: null
  };

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function getAccessToken() {
    if (!state.sb) return '';
    const { data } = await state.sb.auth.getSession();
    return data?.session?.access_token || '';
  }

  async function loadCompanies() {
    if (state.companies.length > 0) return state.companies;
    const slugs = ['tcs', 'amazon'];
    const loaded = [];
    for (const slug of slugs) {
      try {
        const res = await fetch(`/content/companies/${slug}.json`, { cache: 'no-cache' });
        if (res.ok) {
          loaded.push(await res.json());
        }
      } catch (err) {
        console.warn(`Could not load company ${slug}:`, err);
      }
    }
    state.companies = loaded;
    return loaded;
  }

  async function hasExistingJourney(companySlug, track) {
    if (!state.sb || !state.user) return false;
    try {
      const { data } = await state.sb
        .from('placement_journeys')
        .select('id')
        .eq('user_id', state.user.id)
        .eq('company_slug', companySlug)
        .eq('track', track)
        .limit(1);
      return Array.isArray(data) && data.length > 0;
    } catch (_) {
      return false;
    }
  }

  function renderLoading(container, label = 'Loading...') {
    container.innerHTML = `
      <article class="sb-card">
        <div class="sb-skeleton sb-skel-title"></div>
        <div class="sb-skeleton sb-skel-line" style="width: 60%;"></div>
        <div class="sb-skeleton sb-skel-box" style="height: 160px; margin-top: 16px;"></div>
        <p class="sb-greeting-sub" style="margin-top: 12px;">${escapeHtml(label)}</p>
      </article>
    `;
  }

  // ── 1. Company Hub (/placement) ─────────────────────────────
  async function renderCompanyList() {
    const root = document.getElementById('placement-root');
    if (!root) return;
    renderLoading(root, 'Loading placement companies...');

    const companies = await loadCompanies();
    const hasTcsJourney = await hasExistingJourney('tcs', 'ninja');

    if (companies.length === 0) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">💼</div>
            <h2 class="sb-empty-title">No company guides loaded</h2>
            <p class="sb-empty-text">Could not load company placement configurations.</p>
          </div>
        </article>
      `;
      return;
    }

    const cardsHtml = companies.map(c => {
      const roles = (c.roles_hired || []).map(r => `<span class="sb-pill sb-pill-peach">${escapeHtml(r)}</span>`).join('');
      const journeyBtn = c.slug === 'tcs'
        ? `<button type="button" class="sb-btn pl-tcs-journey-btn" style="padding: 8px 14px;">${hasTcsJourney ? 'Continue journey' : 'Start TCS Ninja practice journey'}</button>`
        : '';

      return `
        <article class="sb-card pl-company-card">
          <div class="pl-company-top">
            <div>
              <span class="sb-pill sb-pill-purple">${escapeHtml((c.type || 'company').toUpperCase())}</span>
              <h2 class="pl-company-title">${escapeHtml(c.name)}</h2>
            </div>
            <div class="pl-roles-row">${roles}</div>
          </div>
          <p class="pl-company-overview">${escapeHtml(c.overview || '')}</p>
          <div class="ts-btn-row" style="margin-top: 14px;">
            <a href="/placement/${encodeURIComponent(c.slug)}" class="nt-nav-btn pl-open-company-link" data-slug="${escapeHtml(c.slug)}">View hiring pattern →</a>
            ${journeyBtn}
          </div>
        </article>
      `;
    }).join('');

    root.innerHTML = `
      <div class="sb-card np-hero-banner" style="margin-bottom: 18px;">
        <div class="np-hero-left">
          <div class="np-hero-icon" aria-hidden="true">💼</div>
          <div>
            <h1 class="np-hero-title">Placement Prep</h1>
            <p class="np-hero-sub">Company hiring patterns and SkillBridge practice journeys.</p>
          </div>
        </div>
      </div>
      <div class="pl-company-grid">${cardsHtml}</div>
    `;

    root.querySelectorAll('.pl-open-company-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openRoute({ slug: link.dataset.slug, journey: false }, true);
      });
    });

    root.querySelector('.pl-tcs-journey-btn')?.addEventListener('click', () => {
      openRoute({ slug: 'tcs', journey: true }, true);
    });
  }

  // ── 2. Company Detail Page (/placement/:slug) ───────────────
  async function renderCompanyDetail(slug) {
    const root = document.getElementById('placement-root');
    if (!root) return;
    renderLoading(root, 'Loading company guide...');

    const companies = await loadCompanies();
    const company = companies.find(c => c.slug === slug);
    if (!company) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🔍</div>
            <h2 class="sb-empty-title">Company not found</h2>
            <p class="sb-empty-text">We couldn't find a placement guide for "${escapeHtml(slug)}".</p>
            <button type="button" class="sb-btn" id="pl-back-hub-btn">Back to Placement</button>
          </div>
        </article>
      `;
      document.getElementById('pl-back-hub-btn')?.addEventListener('click', () => openRoute({ slug: '', journey: false }, true));
      return;
    }

    const isTcs = company.slug === 'tcs';
    const hasJourney = isTcs ? await hasExistingJourney('tcs', 'ninja') : false;

    const roundsHtml = (company.rounds || []).map((r, idx) => `
      <article class="sb-card pl-round-card">
        <div class="pl-round-head">
          <span class="sb-pill sb-pill-blue">Round ${idx + 1}</span>
          <span class="sb-pill sb-pill-amber">${escapeHtml(r.difficulty || 'moderate')}</span>
        </div>
        <h3 class="pl-round-title">${escapeHtml(r.name)}</h3>
        <p class="pl-round-meta">${escapeHtml(r.format || '')} ${r.duration ? '· ' + escapeHtml(r.duration) : ''}</p>
        <p class="pl-round-body">${escapeHtml(r.what_is_tested || '')}</p>
        ${r.tips ? `<p class="pl-round-tips"><strong>Prep tip:</strong> ${escapeHtml(r.tips)}</p>` : ''}
      </article>
    `).join('');

    root.innerHTML = `
      <article class="sb-card sb-header-card" style="margin-bottom: 18px;">
        <div class="ts-list-header">
          <div>
            <button type="button" class="nt-nav-btn" id="pl-back-hub-btn" style="margin-bottom: 10px;">← All companies</button>
            <h1 class="sb-greeting" style="margin-bottom: 6px;">${escapeHtml(company.name)} Placement Guide</h1>
            <p class="sb-greeting-sub" style="margin-bottom: 0;">${escapeHtml(company.overview || '')}</p>
          </div>
          ${isTcs ? `
            <div style="flex-shrink: 0;">
              <a href="/placement/tcs/journey" class="sb-btn" id="pl-start-tcs-journey-btn">
                ${hasJourney ? 'Continue journey →' : 'Start TCS Ninja practice journey →'}
              </a>
            </div>
          ` : ''}
        </div>
        ${company.eligibility_notes ? `
          <div class="pl-eligibility-box">
            <strong>Eligibility note:</strong> ${escapeHtml(company.eligibility_notes)}
          </div>
        ` : ''}
      </article>
      <div class="pl-rounds-grid">${roundsHtml}</div>
    `;

    document.getElementById('pl-back-hub-btn')?.addEventListener('click', () => {
      openRoute({ slug: '', journey: false }, true);
    });
    document.getElementById('pl-start-tcs-journey-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      openRoute({ slug: 'tcs', journey: true }, true);
    });
  }

  // ── 3. TCS Ninja Practice Journey (/placement/tcs/journey) ──
  async function fetchJourneyStatus() {
    const token = await getAccessToken();
    const res = await fetch('/api/journey/status?company=tcs&track=ninja', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 404 && !data.error) {
        throw new Error('API route /api/journey/status was not found (404). Please restart "npm run dev" and try again.');
      }
      throw new Error(data.error || `Could not load TCS Ninja practice journey (HTTP ${res.status}).`);
    }
    return data;
  }

  function renderScoreRing(score, passed) {
    const r = 42;
    const c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, Number(score || 0)));
    const offset = c - (pct / 100) * c;
    const strokeColor = passed ? '#4C8B5D' : '#B86A35';

    return `
      <div class="pl-score-ring-wrap">
        <svg width="108" height="108" viewBox="0 0 108 108" class="pl-score-svg" aria-hidden="true">
          <circle cx="54" cy="54" r="${r}" fill="none" stroke="#EFE2D4" stroke-width="9"></circle>
          <circle cx="54" cy="54" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="9"
            stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
            transform="rotate(-90 54 54)"></circle>
        </svg>
        <div class="pl-score-ring-text">
          <strong>${pct}</strong>
          <span>/ 100</span>
        </div>
      </div>
    `;
  }

  function renderResumeStagePanel() {
    const data = state.journeyData;
    const stages = data?.config?.stages || [];
    const resumeStage = stages.find(s => s.id === 'resume') || { pass_threshold: 60 };
    const threshold = Number(resumeStage.pass_threshold ?? 60);

    const resumeAttempts = (data?.results || []).filter(r => r.stage === 'resume');
    const latestAttempt = resumeAttempts[0] || null;
    const activeAttempt = state.selectedAttemptNo
      ? resumeAttempts.find(r => r.attempt_no === state.selectedAttemptNo) || latestAttempt
      : latestAttempt;

    const hasPassedResume = resumeAttempts.some(r => r.passed);
    const shouldShowUpload = state.showUploadForm || !activeAttempt;

    const uploadCardHtml = shouldShowUpload ? `
      <article class="sb-card pl-upload-card">
        <div class="pl-stage-card-head">
          <div>
            <span class="sb-pill sb-pill-peach">Stage 1 · Practice Check</span>
            <h2 class="sb-card-title" style="margin-top: 8px;">Upload your fresher resume (PDF)</h2>
            <p class="sb-card-subtitle">PDF only, max 2 MB. Text is extracted on the server and your original file is never stored.</p>
          </div>
          ${activeAttempt ? `<button type="button" class="nt-nav-btn" id="pl-cancel-reupload-btn">Cancel</button>` : ''}
        </div>

        <div class="pl-dropzone" id="pl-pdf-dropzone">
          <input type="file" id="pl-pdf-input" accept="application/pdf,.pdf" style="display: none;">
          <div class="pl-dropzone-icon">📄</div>
          <div class="pl-dropzone-text">
            ${state.selectedFile
              ? `<strong>${escapeHtml(state.selectedFile.name)}</strong> (${(state.selectedFile.size / 1024).toFixed(0)} KB)`
              : '<strong>Choose a text-based PDF resume</strong> (max 2 MB)'}
          </div>
          <button type="button" class="nt-nav-btn" id="pl-browse-pdf-btn">
            ${state.selectedFile ? 'Change PDF' : 'Select PDF'}
          </button>
        </div>

        <label class="pl-consent-row">
          <input type="checkbox" id="pl-consent-checkbox" ${state.consentChecked ? 'checked' : ''} ${state.isAnalyzing ? 'disabled' : ''}>
          <span>I agree to my resume text being analysed by an AI service. I can delete it anytime.</span>
        </label>

        ${state.errorMsg ? `<div class="pl-error-banner" role="alert">${escapeHtml(state.errorMsg)}</div>` : ''}

        <div class="ts-btn-row" style="margin-top: 14px;">
          <button
            type="button"
            class="sb-btn"
            id="pl-analyze-btn"
            ${(!state.selectedFile || !state.consentChecked || state.isAnalyzing) ? 'disabled' : ''}
          >
            ${state.isAnalyzing ? 'Analyzing resume...' : 'Analyze resume'}
          </button>
        </div>
        <p class="pl-practice-footnote">
          This is a SkillBridge practice score (pass threshold: ${threshold}/100), not TCS's own screening or cutoff.
        </p>
      </article>
    ` : '';

    let resultCardHtml = '';
    if (activeAttempt && !state.showUploadForm) {
      const details = activeAttempt.details || {};
      const categoriesObj = details.categories || {};
      const categories = Object.values(categoriesObj);
      const redFlags = Array.isArray(details.red_flags) ? details.red_flags : [];
      const fixes = Array.isArray(details.fixes) ? details.fixes : [];

      const categoryBarsHtml = categories.map(cat => {
        const pct = cat.max > 0 ? Math.round((cat.score / cat.max) * 100) : 0;
        return `
          <div class="pl-cat-row">
            <div class="pl-cat-head">
              <span class="pl-cat-name">${escapeHtml(cat.label)}</span>
              <span class="pl-cat-score">${escapeHtml(cat.score)} / ${escapeHtml(cat.max)}</span>
            </div>
            <div class="pl-cat-bar-bg">
              <div class="pl-cat-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <p class="pl-cat-reason">${escapeHtml(cat.reason || '')}</p>
          </div>
        `;
      }).join('');

      const redFlagsHtml = redFlags.length > 0
        ? `<div class="pl-feedback-block">
            <h3 class="pl-subhead">Red flags to check</h3>
            <ul class="pl-bullet-list">${redFlags.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
          </div>`
        : '';

      const fixesHtml = fixes.length > 0
        ? `<div class="pl-feedback-block">
            <h3 class="pl-subhead">Actionable fixes</h3>
            <ul class="pl-bullet-list">${fixes.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
          </div>`
        : '';

      const historyHtml = resumeAttempts.map(att => {
        const dt = new Date(att.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const isSelected = att.attempt_no === activeAttempt.attempt_no;
        return `
          <button type="button" class="pl-history-item ${isSelected ? 'active' : ''}" data-attempt="${att.attempt_no}">
            <span>Attempt #${att.attempt_no} · ${escapeHtml(dt)}</span>
            <span class="sb-pill ${att.passed ? 'sb-pill-lime' : 'sb-pill-amber'}">${att.score} / 100</span>
          </button>
        `;
      }).join('');

      resultCardHtml = `
        <article class="sb-card pl-result-card">
          <div class="pl-result-summary">
            ${renderScoreRing(activeAttempt.score, activeAttempt.passed)}
            <div class="pl-result-meta">
              <span class="sb-pill ${activeAttempt.passed ? 'sb-pill-lime' : 'sb-pill-amber'}">
                ${activeAttempt.passed ? 'Passed this stage' : 'Not yet. Improve and re-upload'}
              </span>
              <h2 class="sb-card-title" style="margin: 8px 0 4px;">
                SkillBridge Practice Score: ${activeAttempt.score} / 100
              </h2>
              <p class="sb-card-subtitle" style="margin: 0;">
                Attempt #${activeAttempt.attempt_no} · Practice threshold: ${details.threshold ?? threshold} / 100
              </p>
              <div class="ts-btn-row" style="margin-top: 12px;">
                <button type="button" class="nt-nav-btn" id="pl-reupload-btn">Re-upload resume</button>
                ${hasPassedResume ? `<button type="button" class="sb-btn" id="pl-continue-next-btn">Continue →</button>` : ''}
                <button type="button" class="nt-nav-btn" id="pl-delete-resume-btn" style="color: #B84232;">Delete my resume data</button>
              </div>
            </div>
          </div>

          ${state.errorMsg ? `<div class="pl-error-banner" role="alert">${escapeHtml(state.errorMsg)}</div>` : ''}

          <div class="pl-categories-wrap">
            <h3 class="pl-subhead">Rubric breakdown</h3>
            ${categoryBarsHtml}
          </div>

          <div class="pl-two-col-feedback">
            ${redFlagsHtml}
            ${fixesHtml}
          </div>

          <div class="pl-practice-disclaimer">
            This is a SkillBridge practice score, not TCS's own screening.
          </div>
        </article>

        <article class="sb-card" style="margin-top: 16px;">
          <h3 class="pl-subhead" style="margin-bottom: 10px;">Attempt history</h3>
          <div class="pl-history-list">${historyHtml}</div>
        </article>
      `;
    }

    return `${uploadCardHtml}${resultCardHtml}`;
  }

  function renderLockedStagePanel(stage) {
    return `
      <article class="sb-card">
        <div class="sb-empty-state">
          <div class="sb-empty-icon">🔒</div>
          <span class="sb-pill sb-pill-peach" style="margin-bottom: 10px;">Coming soon</span>
          <h2 class="sb-empty-title">${escapeHtml(stage.title)}</h2>
          <p class="sb-empty-text">
            ${escapeHtml(stage.description)}<br>
            ${stage.unlocked_by_progress
              ? 'You unlocked this stage! This practice module is coming soon.'
              : 'Pass the previous stage first to unlock this stage.'}
          </p>
          <button type="button" class="nt-nav-btn" id="pl-back-resume-stage-btn">← Back to Resume Check</button>
        </div>
      </article>
    `;
  }

  function renderJourneyView() {
    const root = document.getElementById('placement-root');
    if (!root || !state.journeyData) return;

    const { config } = state.journeyData;
    const stages = config.stages || [];
    const activeStage = stages.find(s => s.id === state.selectedStageId) || stages[0];

    const stepperHtml = stages.map((st, idx) => {
      const isSelected = st.id === activeStage.id;
      const isLocked = !st.unlocked;
      const statusText = st.passed
        ? 'Passed'
        : isLocked
          ? (st.available ? 'Locked · Pass previous stage' : 'Locked · Coming soon')
          : 'Active stage';

      return `
        <button
          type="button"
          class="pl-step-item ${isSelected ? 'active' : ''} ${st.passed ? 'passed' : ''} ${isLocked ? 'locked' : ''}"
          data-stage-id="${escapeHtml(st.id)}"
        >
          <div class="pl-step-badge">${st.passed ? '✓' : (isLocked ? '🔒' : idx + 1)}</div>
          <div class="pl-step-info">
            <div class="pl-step-title">${escapeHtml(st.title)}</div>
            <div class="pl-step-sub">${escapeHtml(statusText)}</div>
          </div>
        </button>
      `;
    }).join('');

    let stageBodyHtml = '';
    if (activeStage.id === 'resume') {
      stageBodyHtml = renderResumeStagePanel();
    } else if (activeStage.id === 'foundation' && activeStage.unlocked) {
      stageBodyHtml = '<div id="pl-foundation-root"></div>';
    } else if (activeStage.id === 'interview_technical_managerial' && activeStage.unlocked) {
      stageBodyHtml = '<div id="pl-interview-root"></div>';
    } else {
      stageBodyHtml = renderLockedStagePanel(activeStage);
    }

    if (activeStage.id !== 'foundation' && window.FoundationTest && typeof window.FoundationTest.unmount === 'function') {
      window.FoundationTest.unmount();
    }
    if (activeStage.id !== 'interview_technical_managerial' && window.InterviewStage && typeof window.InterviewStage.unmount === 'function') {
      window.InterviewStage.unmount();
    }

    root.innerHTML = `
      <article class="sb-card sb-header-card" style="margin-bottom: 18px;">
        <div class="ts-list-header">
          <div>
            <button type="button" class="nt-nav-btn" id="pl-back-tcs-btn" style="margin-bottom: 10px;">← Back to TCS</button>
            <h1 class="sb-greeting" style="margin-bottom: 4px;">${escapeHtml(config.title)}</h1>
            <p class="sb-greeting-sub" style="margin-bottom: 0;">${escapeHtml(config.subtitle)}</p>
          </div>
        </div>
      </article>

      <div class="pl-journey-layout">
        <aside class="sb-card pl-stepper-card" aria-label="Journey stages">
          <h2 class="pl-stepper-heading">Journey stages</h2>
          <div class="pl-stepper-list">${stepperHtml}</div>
        </aside>
        <div class="pl-stage-main">${stageBodyHtml}</div>
      </div>
    `;

    document.getElementById('pl-back-tcs-btn')?.addEventListener('click', () => {
      openRoute({ slug: 'tcs', journey: false }, true);
    });

    root.querySelectorAll('.pl-step-item').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedStageId = btn.dataset.stageId || 'resume';
        state.errorMsg = '';
        renderJourneyView();
      });
    });

    document.getElementById('pl-back-resume-stage-btn')?.addEventListener('click', () => {
      state.selectedStageId = 'resume';
      renderJourneyView();
    });

    // Upload controls
    const pdfInput = document.getElementById('pl-pdf-input');
    document.getElementById('pl-browse-pdf-btn')?.addEventListener('click', () => pdfInput?.click());
    pdfInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0] || null;
      state.errorMsg = '';
      if (!file) {
        state.selectedFile = null;
        renderJourneyView();
        return;
      }
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        state.selectedFile = null;
        state.errorMsg = 'Wrong file type. Please choose a PDF file.';
        renderJourneyView();
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        state.selectedFile = null;
        state.errorMsg = 'File is too large. Maximum allowed size is 2 MB.';
        renderJourneyView();
        return;
      }
      state.selectedFile = file;
      renderJourneyView();
    });

    document.getElementById('pl-consent-checkbox')?.addEventListener('change', (e) => {
      state.consentChecked = Boolean(e.target.checked);
      const btn = document.getElementById('pl-analyze-btn');
      if (btn) btn.disabled = !state.selectedFile || !state.consentChecked || state.isAnalyzing;
    });

    document.getElementById('pl-cancel-reupload-btn')?.addEventListener('click', () => {
      state.showUploadForm = false;
      state.errorMsg = '';
      renderJourneyView();
    });

    document.getElementById('pl-analyze-btn')?.addEventListener('click', handleAnalyzeSubmit);

    // Result controls
    document.getElementById('pl-reupload-btn')?.addEventListener('click', () => {
      state.showUploadForm = true;
      state.selectedFile = null;
      state.errorMsg = '';
      renderJourneyView();
    });

    document.getElementById('pl-continue-next-btn')?.addEventListener('click', () => {
      state.selectedStageId = 'foundation';
      renderJourneyView();
    });

    document.getElementById('pl-delete-resume-btn')?.addEventListener('click', handleDeleteResumeData);

    root.querySelectorAll('.pl-history-item').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedAttemptNo = Number(btn.dataset.attempt);
        renderJourneyView();
      });
    });

    if (activeStage.id === 'foundation' && activeStage.unlocked && window.FoundationTest) {
      window.FoundationTest.mount({
        sb: state.sb,
        journeyData: state.journeyData,
        onRefreshJourney: async () => {
          state.journeyData = await fetchJourneyStatus();
        },
        onBackToJourney: () => {
          state.selectedStageId = 'resume';
          fetchJourneyStatus().then(d => {
            state.journeyData = d;
            renderJourneyView();
          }).catch(() => renderJourneyView());
        }
      });
    }

    if (activeStage.id === 'interview_technical_managerial' && activeStage.unlocked && window.InterviewStage) {
      window.InterviewStage.mount({
        sb: state.sb,
        journeyData: state.journeyData,
        onBackToJourney: () => {
          state.selectedStageId = 'resume';
          fetchJourneyStatus().then(d => {
            state.journeyData = d;
            renderJourneyView();
          }).catch(() => renderJourneyView());
        }
      });
    }
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
      reader.readAsDataURL(file);
    });
  }

  async function handleAnalyzeSubmit() {
    if (!state.selectedFile) {
      state.errorMsg = 'Please choose a PDF file first.';
      renderJourneyView();
      return;
    }
    if (!state.consentChecked) {
      state.errorMsg = 'Please tick the consent checkbox before uploading.';
      renderJourneyView();
      return;
    }

    state.isAnalyzing = true;
    state.errorMsg = '';
    renderJourneyView();

    try {
      const fileBase64 = await fileToBase64(state.selectedFile);
      const token = await getAccessToken();

      const res = await fetch('/api/resume/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fileName: state.selectedFile.name,
          mimeType: state.selectedFile.type || 'application/pdf',
          fileBase64,
          consentAccepted: state.consentChecked,
          companySlug: 'tcs',
          track: 'ninja'
        })
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Resume analysis failed. Please try again.');
      }

      state.journeyData = await fetchJourneyStatus();
      state.showUploadForm = false;
      state.selectedFile = null;
      state.selectedAttemptNo = payload.attempt?.attempt_no || null;
      state.errorMsg = '';
    } catch (err) {
      state.errorMsg = err.message || 'Could not analyze resume.';
    } finally {
      state.isAnalyzing = false;
      renderJourneyView();
    }
  }

  async function handleDeleteResumeData() {
    if (!window.confirm('Delete your saved resume text, parsed profile, and resume stage attempts? This cannot be undone.')) {
      return;
    }
    try {
      const token = await getAccessToken();
      const res = await fetch('/api/resume/analyze?company=tcs&track=ninja', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'Could not delete resume data.');

      state.journeyData = await fetchJourneyStatus();
      state.selectedAttemptNo = null;
      state.showUploadForm = true;
      state.selectedFile = null;
      state.errorMsg = '';
      renderJourneyView();
    } catch (err) {
      state.errorMsg = err.message || 'Could not delete resume data.';
      renderJourneyView();
    }
  }

  async function openRoute({ slug = '', journey = false }, pushUrl = false) {
    state.activeSlug = slug || '';
    state.journeyMode = Boolean(journey);
    state.errorMsg = '';

    if (pushUrl && typeof state.onNavigateUrl === 'function') {
      state.onNavigateUrl({ slug: state.activeSlug, journey: state.journeyMode });
    }

    const root = document.getElementById('placement-root');
    if (!root) return;

    if (state.activeSlug === 'tcs' && state.journeyMode) {
      renderLoading(root, 'Loading TCS Ninja practice journey...');
      try {
        state.journeyData = await fetchJourneyStatus();
        state.selectedStageId = 'resume';
        state.showUploadForm = false;
        renderJourneyView();
      } catch (err) {
        root.innerHTML = `
          <article class="sb-card">
            <div class="sb-empty-state">
              <div class="sb-empty-icon">⚠️</div>
              <h2 class="sb-empty-title">Could not load practice journey</h2>
              <p class="sb-empty-text">${escapeHtml(err.message)}</p>
              <button type="button" class="sb-btn" id="pl-retry-journey-btn">Try again</button>
            </div>
          </article>
        `;
        document.getElementById('pl-retry-journey-btn')?.addEventListener('click', () => openRoute({ slug: 'tcs', journey: true }, false));
      }
      return;
    }

    if (state.activeSlug) {
      await renderCompanyDetail(state.activeSlug);
      return;
    }

    await renderCompanyList();
  }

  async function init({ sb, user, initialSlug = '', initialJourney = false, onNavigateUrl }) {
    state.sb = sb;
    state.user = user;
    state.onNavigateUrl = onNavigateUrl;
    await openRoute({ slug: initialSlug, journey: initialJourney }, false);
  }

  window.PlacementTab = {
    init,
    openRoute
  };
})();
