/**
 * SkillBridge — App Shell & Dashboard
 * Handles:
 *   1. Route guards (not logged in -> auth.html, incomplete onboarding -> /onboarding)
 *   2. Persistent 6-tab navigation (Dashboard, Skills to Master, Notes, Tests, Videos, Placement)
 *   3. Dashboard cards with loading, empty, and populated states
 */

(function () {
  const ENV_CONFIG = window.ENV_CONFIG || {};
  const SUPABASE_URL = ENV_CONFIG.SUPABASE_URL || '';
  const SUPABASE_ANON_KEY = ENV_CONFIG.SUPABASE_ANON_KEY || '';

  const TABS = {
    dashboard: { title: 'Dashboard', description: '' },
    skills: {
      title: 'Skills to Master',
      description: 'Coming soon — your role-specific skill checklist and learning sequence will live here.'
    },
    notes: {
      title: 'Notes',
      description: 'Coming soon — concise study notes for every placement topic will live here.'
    },
    tests: {
      title: 'Tests',
      description: 'Coming soon — topic-level placement tests will live here.'
    },
    videos: {
      title: 'Videos',
      description: 'Coming soon — curated video explanations for your target role will live here.'
    },
    placement: {
      title: 'Placement',
      description: 'Coming soon — company-style mock prep and placement readiness tracking will live here.'
    }
  };

  const SKILL_LEVEL_META = [
    { level: 'Advanced', pillClass: 'sb-pill-lime' },
    { level: 'Intermediate', pillClass: 'sb-pill-blue' },
    { level: 'Beginner', pillClass: 'sb-pill-peach' },
    { level: 'Never heard of it', pillClass: 'sb-pill-amber' }
  ];

  let sb = null;
  let activeTab = 'dashboard';

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  // ── Mobile Drawer Controls ──────────────────────────────────
  function setDrawerOpen(open) {
    const sidebar = document.getElementById('sb-sidebar');
    const backdrop = document.getElementById('sb-drawer-backdrop');
    if (sidebar) sidebar.classList.toggle('open', open);
    if (backdrop) backdrop.classList.toggle('open', open);
  }

  // ── Tab Routing ─────────────────────────────────────────────
  function switchTab(tabKey, updateHash = true) {
    const key = TABS[tabKey] ? tabKey : 'dashboard';
    activeTab = key;

    document.querySelectorAll('#sb-nav .sb-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === key);
    });

    const mobileTitle = document.getElementById('sb-mobile-tab-title');
    if (mobileTitle) mobileTitle.textContent = TABS[key].title;

    const dashView = document.getElementById('view-dashboard');
    const skillsView = document.getElementById('view-skills');
    const placeholderView = document.getElementById('view-placeholder');

    if (key === 'dashboard') {
      if (dashView) dashView.style.display = 'block';
      if (skillsView) skillsView.style.display = 'none';
      if (placeholderView) placeholderView.style.display = 'none';
    } else if (key === 'skills') {
      if (dashView) dashView.style.display = 'none';
      if (skillsView) skillsView.style.display = 'block';
      if (placeholderView) placeholderView.style.display = 'none';
    } else {
      if (dashView) dashView.style.display = 'none';
      if (skillsView) skillsView.style.display = 'none';
      if (placeholderView) placeholderView.style.display = 'block';
      const titleEl = document.getElementById('placeholder-title');
      const textEl = document.getElementById('placeholder-text');
      if (titleEl) titleEl.textContent = TABS[key].title;
      if (textEl) textEl.textContent = TABS[key].description;
    }

    if (updateHash && window.location.hash !== `#${key}`) {
      history.replaceState(null, '', `#${key}`);
    }

    setDrawerOpen(false);
  }

  function initNavigation() {
    document.querySelectorAll('#sb-nav .sb-nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('placeholder-back-btn')?.addEventListener('click', () => {
      switchTab('dashboard');
    });

    document.getElementById('sb-open-drawer')?.addEventListener('click', () => setDrawerOpen(true));
    document.getElementById('sb-close-drawer')?.addEventListener('click', () => setDrawerOpen(false));
    document.getElementById('sb-drawer-backdrop')?.addEventListener('click', () => setDrawerOpen(false));

    document.getElementById('sb-logout-btn')?.addEventListener('click', async () => {
      if (sb) await sb.auth.signOut();
      window.location.href = 'auth.html';
    });

    window.addEventListener('hashchange', () => {
      const hashTab = window.location.hash.replace('#', '').trim();
      switchTab(hashTab || 'dashboard', false);
    });

    const initialTab = window.location.hash.replace('#', '').trim();
    switchTab(TABS[initialTab] ? initialTab : 'dashboard', false);
  }

  // ── User Menu ───────────────────────────────────────────────
  function renderUserMenu(profile, user) {
    const fullName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student';
    const role = profile?.target_role || profile?.goal || 'Placement Prep';

    const avatarEl = document.getElementById('sb-user-avatar');
    const nameEl = document.getElementById('sb-user-name');
    const roleEl = document.getElementById('sb-user-role');

    if (avatarEl) avatarEl.textContent = fullName.trim().charAt(0).toUpperCase() || 'S';
    if (nameEl) nameEl.textContent = fullName;
    if (roleEl) roleEl.textContent = role;
  }

  // ── Card 1: Header Card ─────────────────────────────────────
  function renderHeaderCard(profile, user) {
    const container = document.getElementById('card-header');
    if (!container) return;

    if (!profile) {
      container.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">👋</div>
          <h2 class="sb-empty-title">Could not load your goals</h2>
          <p class="sb-empty-text">Update your placement profile to see your personalized summary here.</p>
          <a href="/onboarding?edit=true" class="sb-btn">Edit goals</a>
        </div>
      `;
      return;
    }

    const rawName = profile.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there';
    const firstName = rawName.trim().split(' ')[0] || 'there';
    const targetRole = profile.target_role || profile.goal || 'Not set';
    const companyType = profile.target_company_type || 'Not specified';
    const timeLeft = profile.placement_timeline || 'Timeline not set';

    container.innerHTML = `
      <h1 class="sb-greeting">Welcome back, ${escapeHtml(firstName)}</h1>
      <p class="sb-greeting-sub">Here is your saved placement setup. You can update your goals anytime.</p>
      <div class="sb-meta-pills">
        <span class="sb-pill sb-pill-peach">🎯 Role: ${escapeHtml(targetRole)}</span>
        <span class="sb-pill sb-pill-blue">🏢 Company: ${escapeHtml(companyType)}</span>
        <span class="sb-pill sb-pill-purple">⏳ Time left: ${escapeHtml(timeLeft)}</span>
      </div>
    `;
  }

  // ── Card 2: Skill Overview Card ─────────────────────────────
  function renderSkillOverviewCard(assessments) {
    const body = document.getElementById('card-skills-body');
    if (!body) return;

    if (!Array.isArray(assessments) || assessments.length === 0) {
      body.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">📋</div>
          <h3 class="sb-empty-title">No skill ratings saved yet</h3>
          <p class="sb-empty-text">Complete your skill self-assessment to view your skill breakdown by level.</p>
          <a href="/onboarding?edit=true" class="sb-btn">Rate your skills</a>
        </div>
      `;
      return;
    }

    const grouped = {
      'Advanced': [],
      'Intermediate': [],
      'Beginner': [],
      'Never heard of it': []
    };

    assessments.forEach(item => {
      if (grouped[item.level]) {
        grouped[item.level].push(item.skill_name);
      }
    });

    const html = SKILL_LEVEL_META.map(({ level, pillClass }) => {
      const skills = grouped[level] || [];
      const tagsHtml = skills.length > 0
        ? skills.map(name => `<span class="sb-pill ${pillClass}">${escapeHtml(name)}</span>`).join('')
        : `<p class="sb-none-text">No skills rated at this level</p>`;

      return `
        <div class="sb-level-box">
          <div class="sb-level-top">
            <span class="sb-level-name">${escapeHtml(level)}</span>
            <span class="sb-level-count">${skills.length}</span>
          </div>
          <div class="sb-skill-tags">${tagsHtml}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `<div class="sb-level-groups">${html}</div>`;
  }

  // ── Card 3: Areas to Improve (Empty State + Future List) ────
  function renderAreasToImproveCard(areas) {
    const body = document.getElementById('card-areas-body');
    if (!body) return;

    if (!Array.isArray(areas) || areas.length === 0) {
      body.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">🧪</div>
          <h3 class="sb-empty-title">No test results yet</h3>
          <p class="sb-empty-text">Take topic tests to see what to improve.</p>
          <button type="button" class="sb-btn" id="sb-go-tests-btn">Go to Tests →</button>
        </div>
      `;
      document.getElementById('sb-go-tests-btn')?.addEventListener('click', () => {
        switchTab('tests');
      });
      return;
    }

    const listHtml = areas.map(area => `
      <div class="sb-improve-item">
        <div>
          <div class="sb-improve-topic">${escapeHtml(area.topic || area.skill_name)}</div>
          <div class="sb-improve-note">${escapeHtml(area.note || 'Needs revision')}</div>
        </div>
        ${area.score !== undefined ? `<span class="sb-pill sb-pill-amber">${escapeHtml(area.score)}%</span>` : ''}
      </div>
    `).join('');

    body.innerHTML = `<div class="sb-improve-list">${listHtml}</div>`;
  }

  // ── Card 4: Progress Card (Empty State + Future List) ───────
  function renderProgressCard(progressItems) {
    const body = document.getElementById('card-progress-body');
    if (!body) return;

    if (!Array.isArray(progressItems) || progressItems.length === 0) {
      body.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">📈</div>
          <h3 class="sb-empty-title">No activity yet</h3>
          <p class="sb-empty-text">Your progress will appear here once you start learning.</p>
        </div>
      `;
      return;
    }

    const listHtml = progressItems.map(item => `
      <div class="sb-improve-item">
        <div>
          <div class="sb-improve-topic">${escapeHtml(item.label)}</div>
          <div class="sb-improve-note">${escapeHtml(item.detail || '')}</div>
        </div>
        <span class="sb-pill sb-pill-blue">${escapeHtml(item.value)}</span>
      </div>
    `).join('');

    body.innerHTML = `<div class="sb-improve-list">${listHtml}</div>`;
  }

  // ── Route Guards & Init ─────────────────────────────────────
  async function initApp() {
    initNavigation();

    const lib = window.supabase || window.supabasejs;
    if (!lib || !lib.createClient) {
      console.error('Supabase library not loaded.');
      return;
    }

    sb = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // Guard 1: Must be logged in
    const { data: { session }, error: sessErr } = await sb.auth.getSession();
    if (sessErr || !session) {
      window.location.href = 'auth.html';
      return;
    }

    const user = session.user;

    // Guard 2: Must have completed onboarding
    const { data: profile, error: profErr } = await sb
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profErr) {
      console.error('Could not load profile:', profErr);
      renderHeaderCard(null, user);
      renderSkillOverviewCard([]);
      renderAreasToImproveCard([]);
      renderProgressCard([]);
      return;
    }

    if (!profile || profile.onboarding_completed !== true) {
      window.location.href = '/onboarding';
      return;
    }

    renderUserMenu(profile, user);
    renderHeaderCard(profile, user);

    // Fetch saved skill assessments for the user's target role
    const targetRole = profile.target_role || profile.goal || '';
    let assessmentsQuery = sb
      .from('user_skill_assessments')
      .select('skill_name, skill_group, level')
      .eq('user_id', user.id);

    if (targetRole) {
      assessmentsQuery = assessmentsQuery.eq('role', targetRole);
    }

    const { data: assessments, error: assessErr } = await assessmentsQuery;
    if (assessErr) {
      console.warn('Could not load skill assessments:', assessErr);
    }

    renderSkillOverviewCard(assessments || []);
    renderAreasToImproveCard([]);

    const syncDashboardProgress = (stats) => {
      if (!stats || !stats.hasAnyProgress) {
        renderProgressCard([]);
        return;
      }
      renderProgressCard([
        {
          label: 'Topics mastered',
          detail: stats.learningTopics > 0 ? `${stats.learningTopics} currently learning` : 'Keep going topic by topic',
          value: `${stats.doneTopics} of ${stats.totalTopics} done`
        }
      ]);
    };

    if (window.SkillsToMaster && typeof window.SkillsToMaster.load === 'function') {
      const stats = await window.SkillsToMaster.load({
        sb,
        user,
        profile,
        assessments: assessments || [],
        onProgressChange: syncDashboardProgress
      });
      syncDashboardProgress(stats);
    } else {
      renderProgressCard([]);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
