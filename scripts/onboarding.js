/**
 * SkillBridge — Post-Login 4-Step Onboarding Wizard
 * Step 1: Goals
 * Step 2: Required skills (read-only from skills_config.js)
 * Step 3: Self-assessment
 * Step 4: Save & finish -> redirect to /dashboard
 */

(function () {
  const ENV_CONFIG = window.ENV_CONFIG || {};
  const SUPABASE_URL = ENV_CONFIG.SUPABASE_URL || '';
  const SUPABASE_ANON_KEY = ENV_CONFIG.SUPABASE_ANON_KEY || '';

  const STEP_TITLES = {
    1: 'Set your placement goals',
    2: 'Review required skills',
    3: 'Rate your current skill levels',
    4: 'Save your placement profile'
  };

  let sb = null;
  let currentUser = null;
  let currentStep = 1;
  let timelineMode = 'months';

  let draftState = {
    step: 1,
    timelineMode: 'months',
    goals: {
      target_role: '',
      target_company_type: '',
      study_year: '',
      branch: '',
      placement_months: '',
      placement_date: '',
      weekly_prep_hours: ''
    },
    skills: {} // { [skillName]: level }
  };

  function getDraftKey(userId) {
    return `sb_onboarding_draft_${userId}`;
  }

  function saveDraft() {
    if (!currentUser) return;
    draftState.step = currentStep;
    draftState.timelineMode = timelineMode;
    try {
      localStorage.setItem(getDraftKey(currentUser.id), JSON.stringify(draftState));
    } catch (err) {
      console.warn('Could not save onboarding draft locally:', err);
    }
  }

  function loadDraft(userId) {
    try {
      const raw = localStorage.getItem(getDraftKey(userId));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function clearDraft(userId) {
    try {
      localStorage.removeItem(getDraftKey(userId));
    } catch (err) {
      // ignore
    }
  }

  function showAlert(message) {
    const el = document.getElementById('ob-alert');
    if (!el) return;
    if (!message) {
      el.style.display = 'none';
      el.textContent = '';
      return;
    }
    el.textContent = message;
    el.style.display = 'block';
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function getRoleConfig(role) {
    const map = window.ROLE_SKILLS_CONFIG || {};
    return map[role] || map['Software Developer'];
  }

  function getAllSkillsForRole(role) {
    const cfg = getRoleConfig(role);
    const core = (cfg.core || []).map(s => ({ ...s, group: 'core', groupLabel: 'Core' }));
    const good = (cfg.goodToHave || []).map(s => ({ ...s, group: 'good_to_have', groupLabel: 'Good to have' }));
    return [...core, ...good];
  }

  function formatPlacementTimeline() {
    if (timelineMode === 'date') {
      return draftState.goals.placement_date
        ? `Target: ${draftState.goals.placement_date}`
        : '';
    }
    const months = Number(draftState.goals.placement_months);
    if (!months) return '';
    return months === 1 ? '1 month left' : `${months} months left`;
  }

  function parseStoredTimeline(timelineStr) {
    if (!timelineStr) return;
    if (timelineStr.startsWith('Target: ')) {
      timelineMode = 'date';
      draftState.goals.placement_date = timelineStr.replace('Target: ', '').trim();
    } else {
      const match = String(timelineStr).match(/\d+/);
      if (match) {
        timelineMode = 'months';
        draftState.goals.placement_months = match[0];
      }
    }
  }

  function applyTimelineMode(mode) {
    timelineMode = mode === 'date' ? 'date' : 'months';
    const monthsWrap = document.getElementById('ob-months-wrap');
    const dateWrap = document.getElementById('ob-date-wrap');
    if (monthsWrap) monthsWrap.style.display = timelineMode === 'months' ? 'block' : 'none';
    if (dateWrap) dateWrap.style.display = timelineMode === 'date' ? 'block' : 'none';

    document.querySelectorAll('.ob-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === timelineMode);
    });
  }

  function populateStep1Inputs() {
    const g = draftState.goals;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null) el.value = val;
    };
    setVal('ob-target-role', g.target_role);
    setVal('ob-company-type', g.target_company_type);
    setVal('ob-study-year', g.study_year);
    setVal('ob-branch', g.branch);
    setVal('ob-placement-months', g.placement_months);
    setVal('ob-placement-date', g.placement_date);
    setVal('ob-weekly-hours', g.weekly_prep_hours);
    applyTimelineMode(timelineMode);
  }

  function readStep1Inputs() {
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    draftState.goals.target_role = val('ob-target-role');
    draftState.goals.target_company_type = val('ob-company-type');
    draftState.goals.study_year = val('ob-study-year');
    draftState.goals.branch = val('ob-branch');
    draftState.goals.placement_months = val('ob-placement-months');
    draftState.goals.placement_date = val('ob-placement-date');
    draftState.goals.weekly_prep_hours = val('ob-weekly-hours');
  }

  function clearStep1Errors() {
    document.querySelectorAll('#step-panel-1 .ob-input').forEach(el => {
      el.classList.remove('ob-input-error');
    });
  }

  function validateStep1() {
    readStep1Inputs();
    clearStep1Errors();
    const g = draftState.goals;
    const missing = [];

    const mark = (id, msg) => {
      document.getElementById(id)?.classList.add('ob-input-error');
      missing.push(msg);
    };

    if (!g.target_role) mark('ob-target-role', 'target role');
    if (!g.target_company_type) mark('ob-company-type', 'target company type');
    if (!g.study_year) mark('ob-study-year', 'year of study');
    if (!g.branch) mark('ob-branch', 'branch');

    if (timelineMode === 'months') {
      const m = Number(g.placement_months);
      if (!g.placement_months || !Number.isFinite(m) || m < 1 || m > 48) {
        mark('ob-placement-months', 'months left (1–48)');
      }
    } else if (!g.placement_date) {
      mark('ob-placement-date', 'placement target date');
    }

    const hrs = Number(g.weekly_prep_hours);
    if (!g.weekly_prep_hours || !Number.isFinite(hrs) || hrs < 1 || hrs > 80) {
      mark('ob-weekly-hours', 'hours per week (1–80)');
    }

    if (missing.length > 0) {
      showAlert(`Please complete: ${missing.join(', ')}.`);
      return false;
    }

    showAlert('');
    saveDraft();
    return true;
  }

  function renderStep2() {
    const role = draftState.goals.target_role || 'Software Developer';
    const cfg = getRoleConfig(role);

    const titleEl = document.getElementById('ob-step2-role-name');
    const summaryEl = document.getElementById('ob-step2-role-summary');
    if (titleEl) titleEl.textContent = role;
    if (summaryEl) summaryEl.textContent = cfg.summary || '';

    const renderGroup = (containerId, items) => {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.innerHTML = '';
      (items || []).forEach(skill => {
        const card = document.createElement('div');
        card.className = 'ob-readonly-item';

        const name = document.createElement('div');
        name.className = 'ob-readonly-name';
        name.textContent = skill.name;

        const why = document.createElement('div');
        why.className = 'ob-readonly-why';
        why.textContent = skill.why;

        card.appendChild(name);
        card.appendChild(why);
        container.appendChild(card);
      });
    };

    renderGroup('ob-core-skills-list', cfg.core);
    renderGroup('ob-good-skills-list', cfg.goodToHave);
  }

  function updateRatedCounter(skillsList) {
    const rated = skillsList.filter(s => Boolean(draftState.skills[s.name])).length;
    const counterEl = document.getElementById('ob-rated-counter');
    if (counterEl) {
      counterEl.textContent = `${rated} of ${skillsList.length} rated`;
    }
  }

  function renderStep3() {
    const role = draftState.goals.target_role || 'Software Developer';
    const skillsList = getAllSkillsForRole(role);
    const levels = window.SKILL_LEVELS || ['Never heard of it', 'Beginner', 'Intermediate', 'Advanced'];
    const container = document.getElementById('ob-assessment-list');
    if (!container) return;

    container.innerHTML = '';
    skillsList.forEach(skill => {
      const card = document.createElement('div');
      card.className = 'ob-assess-card';
      card.dataset.skillName = skill.name;

      const top = document.createElement('div');
      top.className = 'ob-assess-top';

      const name = document.createElement('div');
      name.className = 'ob-assess-name';
      name.textContent = skill.name;

      const pill = document.createElement('span');
      pill.className = `ob-pill ${skill.group === 'core' ? 'ob-pill-purple' : 'ob-pill-amber'}`;
      pill.textContent = skill.groupLabel;

      top.appendChild(name);
      top.appendChild(pill);

      const grid = document.createElement('div');
      grid.className = 'ob-level-grid';

      levels.forEach(level => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ob-level-btn';
        if (draftState.skills[skill.name] === level) {
          btn.classList.add('selected');
        }
        btn.textContent = level;
        btn.addEventListener('click', () => {
          draftState.skills[skill.name] = level;
          card.classList.remove('unrated-error');
          grid.querySelectorAll('.ob-level-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          updateRatedCounter(skillsList);
          saveDraft();
        });
        grid.appendChild(btn);
      });

      card.appendChild(top);
      card.appendChild(grid);
      container.appendChild(card);
    });

    updateRatedCounter(skillsList);
  }

  function validateStep3() {
    const role = draftState.goals.target_role || 'Software Developer';
    const skillsList = getAllSkillsForRole(role);
    let firstErrorCard = null;
    let unratedCount = 0;

    document.querySelectorAll('#ob-assessment-list .ob-assess-card').forEach(card => {
      const skillName = card.dataset.skillName;
      if (!draftState.skills[skillName]) {
        card.classList.add('unrated-error');
        unratedCount++;
        if (!firstErrorCard) firstErrorCard = card;
      } else {
        card.classList.remove('unrated-error');
      }
    });

    if (unratedCount > 0) {
      showAlert(`Please rate all skills before continuing (${unratedCount} remaining).`);
      if (firstErrorCard) {
        firstErrorCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }

    showAlert('');
    saveDraft();
    return true;
  }

  function renderStep4() {
    const g = draftState.goals;
    const goalsContainer = document.getElementById('ob-summary-goals');
    if (goalsContainer) {
      const items = [
        ['Target role', g.target_role],
        ['Company type', g.target_company_type],
        ['Year & branch', `${g.study_year} · ${g.branch}`],
        ['Placement timeline', formatPlacementTimeline()],
        ['Weekly prep time', `${g.weekly_prep_hours} hrs/week`]
      ];
      goalsContainer.innerHTML = '';
      items.forEach(([label, value]) => {
        const wrap = document.createElement('div');
        wrap.className = 'ob-summary-item';
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value || '—';
        wrap.appendChild(dt);
        wrap.appendChild(dd);
        goalsContainer.appendChild(wrap);
      });
    }

    const skillsContainer = document.getElementById('ob-summary-skills');
    if (skillsContainer) {
      const skillsList = getAllSkillsForRole(g.target_role);
      skillsContainer.innerHTML = '';
      skillsList.forEach(skill => {
        const row = document.createElement('div');
        row.className = 'ob-summary-skill-row';

        const nameEl = document.createElement('span');
        nameEl.className = 'ob-summary-skill-name';
        nameEl.textContent = skill.name;

        const level = draftState.skills[skill.name] || 'Not rated';
        const pill = document.createElement('span');
        const pillClass = level === 'Advanced'
          ? 'ob-pill-lime'
          : level === 'Intermediate'
            ? 'ob-pill-blue'
            : level === 'Beginner'
              ? 'ob-pill-peach'
              : 'ob-pill-amber';
        pill.className = `ob-pill ${pillClass}`;
        pill.textContent = level;

        row.appendChild(nameEl);
        row.appendChild(pill);
        skillsContainer.appendChild(row);
      });
    }
  }

  function updateStepperUI() {
    const pct = currentStep * 25;
    document.getElementById('ob-step-eyebrow').textContent = `Step ${currentStep} of 4`;
    document.getElementById('ob-step-title').textContent = STEP_TITLES[currentStep];
    document.getElementById('ob-progress-pct').textContent = `${pct}%`;

    const fill = document.getElementById('ob-progress-fill');
    const track = document.getElementById('ob-progress-track');
    if (fill) fill.style.width = `${pct}%`;
    if (track) track.setAttribute('aria-valuenow', String(pct));

    document.querySelectorAll('.ob-step-item').forEach(item => {
      const s = Number(item.dataset.step);
      item.classList.toggle('active', s === currentStep);
      item.classList.toggle('done', s < currentStep);
    });

    for (let s = 1; s <= 4; s++) {
      const panel = document.getElementById(`step-panel-${s}`);
      if (panel) panel.style.display = s === currentStep ? 'block' : 'none';
    }

    const backBtn = document.getElementById('ob-back-btn');
    const nextBtn = document.getElementById('ob-next-btn');
    if (backBtn) backBtn.style.visibility = currentStep === 1 ? 'hidden' : 'visible';
    if (nextBtn) nextBtn.textContent = currentStep === 4 ? 'Save & Finish →' : 'Next →';
  }

  function goToStep(step) {
    currentStep = Math.max(1, Math.min(4, step));
    showAlert('');

    if (currentStep === 1) populateStep1Inputs();
    if (currentStep === 2) renderStep2();
    if (currentStep === 3) renderStep3();
    if (currentStep === 4) renderStep4();

    updateStepperUI();
    saveDraft();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveOnboardingToDatabase() {
    const nextBtn = document.getElementById('ob-next-btn');
    const backBtn = document.getElementById('ob-back-btn');
    if (nextBtn) {
      nextBtn.disabled = true;
      nextBtn.textContent = 'Saving...';
    }
    if (backBtn) backBtn.disabled = true;
    showAlert('');

    const g = draftState.goals;
    const role = g.target_role;
    const timelineStr = formatPlacementTimeline();
    const hoursInt = parseInt(g.weekly_prep_hours, 10) || 10;
    const nowIso = new Date().toISOString();

    try {
      // 1. Save placement goals on profiles
      const profilePayload = {
        id: currentUser.id,
        full_name: currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || 'Student',
        branch: g.branch,
        study_year: g.study_year,
        target_role: role,
        goal: role,
        dream_job: role,
        target_company_type: g.target_company_type,
        placement_timeline: timelineStr,
        weekly_prep_hours: hoursInt,
        onboarding_completed: true,
        onboarding_completed_at: nowIso,
        updated_at: nowIso
      };

      const { error: profileError } = await sb
        .from('profiles')
        .upsert(profilePayload, { onConflict: 'id' });

      if (profileError) {
        throw new Error(profileError.message || 'Could not save profile goals.');
      }

      // 2. Save per-skill self-assessments
      const skillsList = getAllSkillsForRole(role);
      const assessmentRows = skillsList.map(skill => ({
        user_id: currentUser.id,
        role: role,
        skill_name: skill.name,
        skill_group: skill.group,
        level: draftState.skills[skill.name],
        updated_at: nowIso
      }));

      // Replace previous ratings for this user+role cleanly
      await sb
        .from('user_skill_assessments')
        .delete()
        .eq('user_id', currentUser.id)
        .eq('role', role);

      const { error: skillsError } = await sb
        .from('user_skill_assessments')
        .insert(assessmentRows);

      if (skillsError) {
        throw new Error(skillsError.message || 'Could not save skill assessments.');
      }

      // 3. Clear local draft and show ready screen
      clearDraft(currentUser.id);
      document.getElementById('ob-save-review').style.display = 'none';
      document.getElementById('ob-nav-footer').style.display = 'none';
      document.getElementById('ob-ready-screen').style.display = 'flex';

      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1800);
    } catch (err) {
      console.error('Failed to save onboarding:', err);
      showAlert(`Could not save your profile: ${err.message}`);
      if (nextBtn) {
        nextBtn.disabled = false;
        nextBtn.textContent = 'Save & Finish →';
      }
      if (backBtn) backBtn.disabled = false;
    }
  }

  function wireEvents() {
    // Timeline mode toggle
    document.querySelectorAll('.ob-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        applyTimelineMode(btn.dataset.mode);
        saveDraft();
      });
    });

    // Weekly hours preset chips
    document.querySelectorAll('.ob-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const input = document.getElementById('ob-weekly-hours');
        if (input) {
          input.value = chip.dataset.hours;
          input.classList.remove('ob-input-error');
        }
        readStep1Inputs();
        saveDraft();
      });
    });

    // Auto-save Step 1 inputs on change
    document.querySelectorAll('#step-panel-1 .ob-input').forEach(el => {
      el.addEventListener('input', () => {
        el.classList.remove('ob-input-error');
        readStep1Inputs();
        saveDraft();
      });
      el.addEventListener('change', () => {
        el.classList.remove('ob-input-error');
        readStep1Inputs();
        saveDraft();
      });
    });

    // Back / Next buttons
    document.getElementById('ob-back-btn')?.addEventListener('click', () => {
      if (currentStep > 1) goToStep(currentStep - 1);
    });

    document.getElementById('ob-next-btn')?.addEventListener('click', () => {
      if (currentStep === 1) {
        if (!validateStep1()) return;
        goToStep(2);
      } else if (currentStep === 2) {
        goToStep(3);
      } else if (currentStep === 3) {
        if (!validateStep3()) return;
        goToStep(4);
      } else if (currentStep === 4) {
        saveOnboardingToDatabase();
      }
    });

    // Logout
    document.getElementById('ob-logout-btn')?.addEventListener('click', async () => {
      if (sb) await sb.auth.signOut();
      window.location.href = 'auth.html';
    });
  }

  async function init() {
    const lib = window.supabase || window.supabasejs;
    if (!lib || !lib.createClient) {
      showAlert('Authentication library failed to load. Please refresh the page.');
      return;
    }

    sb = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    const { data: { session }, error: sessError } = await sb.auth.getSession();
    if (sessError || !session) {
      window.location.href = 'auth.html';
      return;
    }

    currentUser = session.user;
    const badge = document.getElementById('ob-user-badge');
    if (badge) {
      badge.textContent = currentUser.user_metadata?.full_name || currentUser.email || 'Student';
    }

    const params = new URLSearchParams(window.location.search);
    const isEditMode = params.get('edit') === 'true';

    // Load saved profile
    const { data: profile } = await sb
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .maybeSingle();

    // Completed users should never see onboarding again unless they click "Edit goals"
    if (profile?.onboarding_completed && !isEditMode) {
      window.location.href = '/dashboard';
      return;
    }

    // Restore local draft if present, otherwise pre-fill from saved profile
    const savedDraft = loadDraft(currentUser.id);
    if (savedDraft && savedDraft.goals) {
      draftState = savedDraft;
      timelineMode = savedDraft.timelineMode || 'months';
      currentStep = savedDraft.step || 1;
    } else if (profile) {
      const allowedRoles = window.ONBOARDING_ROLES || [];
      const savedRole = profile.target_role || profile.goal || profile.dream_job || '';
      draftState.goals.target_role = allowedRoles.includes(savedRole) ? savedRole : '';
      draftState.goals.target_company_type = profile.target_company_type || '';
      draftState.goals.study_year = profile.study_year || '';
      draftState.goals.branch = profile.branch || currentUser.user_metadata?.branch || '';
      draftState.goals.weekly_prep_hours = profile.weekly_prep_hours ? String(profile.weekly_prep_hours) : '';
      parseStoredTimeline(profile.placement_timeline);

      if (draftState.goals.target_role) {
        const { data: savedSkills } = await sb
          .from('user_skill_assessments')
          .select('skill_name, level')
          .eq('user_id', currentUser.id)
          .eq('role', draftState.goals.target_role);

        (savedSkills || []).forEach(row => {
          draftState.skills[row.skill_name] = row.level;
        });
      }
    } else {
      draftState.goals.branch = currentUser.user_metadata?.branch || '';
    }

    wireEvents();
    goToStep(currentStep);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
