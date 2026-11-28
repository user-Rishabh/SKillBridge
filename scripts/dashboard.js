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

  function parseRouteFromLocation() {
    const path = window.location.pathname.replace(/\/+$/, '');
    if (path === '/notes' || path.startsWith('/notes/')) {
      const topicId = path.startsWith('/notes/') ? decodeURIComponent(path.slice('/notes/'.length)) : '';
      return { tab: 'notes', topicId };
    }
    if (path === '/tests' || path.startsWith('/tests/')) {
      const topicId = path.startsWith('/tests/') ? decodeURIComponent(path.slice('/tests/'.length)) : '';
      return { tab: 'tests', topicId };
    }
    const hashTab = window.location.hash.replace('#', '').trim();
    return { tab: TABS[hashTab] ? hashTab : 'dashboard', topicId: '' };
  }

  // ── Tab Routing ─────────────────────────────────────────────
  function switchTab(tabKey, updateUrl = true, subTopicId = '') {
    const key = TABS[tabKey] ? tabKey : 'dashboard';
    activeTab = key;

    document.querySelectorAll('#sb-nav .sb-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === key);
    });

    const mobileTitle = document.getElementById('sb-mobile-tab-title');
    if (mobileTitle) mobileTitle.textContent = TABS[key].title;

    const dashView = document.getElementById('view-dashboard');
    const skillsView = document.getElementById('view-skills');
    const notesView = document.getElementById('view-notes');
    const testsView = document.getElementById('view-tests');
    const placeholderView = document.getElementById('view-placeholder');

    if (dashView) dashView.style.display = key === 'dashboard' ? 'block' : 'none';
    if (skillsView) skillsView.style.display = key === 'skills' ? 'block' : 'none';
    if (notesView) notesView.style.display = key === 'notes' ? 'block' : 'none';
    if (testsView) testsView.style.display = key === 'tests' ? 'block' : 'none';

    if (key !== 'dashboard' && key !== 'skills' && key !== 'notes' && key !== 'tests') {
      if (placeholderView) placeholderView.style.display = 'block';
      const titleEl = document.getElementById('placeholder-title');
      const textEl = document.getElementById('placeholder-text');
      if (titleEl) titleEl.textContent = TABS[key].title;
      if (textEl) textEl.textContent = TABS[key].description;
    } else if (placeholderView) {
      placeholderView.style.display = 'none';
    }

    if (updateUrl) {
      if (key === 'notes') {
        const targetPath = subTopicId ? `/notes/${encodeURIComponent(subTopicId)}` : '/notes';
        if (window.location.pathname !== targetPath) {
          history.pushState(null, '', targetPath);
        }
      } else if (key === 'tests') {
        const targetPath = subTopicId ? `/tests/${encodeURIComponent(subTopicId)}` : '/tests';
        if (window.location.pathname !== targetPath) {
          history.pushState(null, '', targetPath);
        }
      } else {
        const targetUrl = `/dashboard#${key}`;
        if (window.location.pathname !== '/dashboard' || window.location.hash !== `#${key}`) {
          history.pushState(null, '', targetUrl);
        }
      }
    }

    setDrawerOpen(false);
  }

  function initNavigation() {
    document.querySelectorAll('#sb-nav .sb-nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        if (tab === 'notes') {
          switchTab('notes', true);
          if (window.NotesTab) window.NotesTab.showSkillPicker(false);
        } else if (tab === 'tests') {
          switchTab('tests', true);
          if (window.TestsTab) window.TestsTab.openTopic('', false);
        } else {
          switchTab(tab, true);
        }
      });
    });

    document.getElementById('placeholder-back-btn')?.addEventListener('click', () => {
      switchTab('dashboard', true);
    });

    document.getElementById('sb-open-drawer')?.addEventListener('click', () => setDrawerOpen(true));
    document.getElementById('sb-close-drawer')?.addEventListener('click', () => setDrawerOpen(false));
    document.getElementById('sb-drawer-backdrop')?.addEventListener('click', () => setDrawerOpen(false));

    document.getElementById('sb-logout-btn')?.addEventListener('click', async () => {
      if (sb) await sb.auth.signOut();
      window.location.href = '/auth.html';
    });

    const handleRouteSync = () => {
      const route = parseRouteFromLocation();
      switchTab(route.tab, false);
      if (route.tab === 'notes' && window.NotesTab) {
        if (route.topicId) window.NotesTab.selectTopic(route.topicId, false);
        else window.NotesTab.showSkillPicker(false);
      }
      if (route.tab === 'tests' && window.TestsTab) {
        window.TestsTab.openTopic(route.topicId || '', false);
      }
    };

    window.addEventListener('hashchange', handleRouteSync);
    window.addEventListener('popstate', handleRouteSync);

    const initial = parseRouteFromLocation();
    switchTab(initial.tab, false);
  }

  // ── User Menu ───────────────────────────────────────────────
  function renderUserMenu(profile, user) {
    const fullName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student';
    const subParts = [profile?.branch, profile?.study_year].filter(Boolean);
    const subtitle = subParts.length > 0 ? subParts.join(' · ') : (profile?.target_role || profile?.goal || 'Placement Prep');

    const avatarEl = document.getElementById('sb-user-avatar');
    const nameEl = document.getElementById('sb-user-name');
    const roleEl = document.getElementById('sb-user-role');

    if (avatarEl) avatarEl.textContent = fullName.trim().charAt(0).toUpperCase() || 'S';
    if (nameEl) nameEl.textContent = fullName;
    if (roleEl) roleEl.textContent = subtitle;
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
      <div class="sb-hero-top">
        <div>
          <h1 class="sb-greeting">Welcome back, ${escapeHtml(firstName)} 👋</h1>
          <p class="sb-greeting-sub">Here is your saved placement setup. You can update your goals anytime.</p>
        </div>
      </div>
      <div class="sb-meta-pills">
        <span class="sb-meta-pill">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          Role: ${escapeHtml(targetRole)}
        </span>
        <span class="sb-meta-pill">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>
          Company: ${escapeHtml(companyType)}
        </span>
        <span class="sb-meta-pill">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          Time left: ${escapeHtml(timeLeft)}
        </span>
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

    const LEVEL_ICONS = {
      'Advanced': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
      'Intermediate': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
      'Beginner': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>',
      'Never heard of it': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>'
    };

    const html = SKILL_LEVEL_META.map(({ level, pillClass }) => {
      const skills = grouped[level] || [];
      const tagsHtml = skills.length > 0
        ? skills.map(name => `<span class="sb-pill ${pillClass}">${escapeHtml(name)}</span>`).join('')
        : `<p class="sb-none-text">No skills rated at this level</p>`;

      return `
        <div class="sb-level-box">
          <div class="sb-level-top">
            <div class="sb-level-heading">
              <span class="sb-level-icon" aria-hidden="true">${LEVEL_ICONS[level] || ''}</span>
              <span class="sb-level-name">${escapeHtml(level)}</span>
            </div>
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
          <div class="sb-empty-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </div>
          <h3 class="sb-empty-title">No test results yet</h3>
          <p class="sb-empty-text">Take topic tests to see what to improve.</p>
          <button type="button" class="sb-btn" id="sb-go-tests-btn">Go to Tests →</button>
        </div>
      `;
      document.getElementById('sb-go-tests-btn')?.addEventListener('click', () => {
        switchTab('tests', true);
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
          <div class="sb-empty-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
          </div>
          <h3 class="sb-empty-title">No activity yet</h3>
          <p class="sb-empty-text">Start learning to see your progress!</p>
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
        onProgressChange: (nextStats, updatedTopicId, updatedStatus) => {
          syncDashboardProgress(nextStats);
          if (updatedTopicId && window.NotesTab && typeof window.NotesTab.setStatusLocally === 'function') {
            window.NotesTab.setStatusLocally(updatedTopicId, updatedStatus);
          }
        }
      });
      syncDashboardProgress(stats);
    } else {
      renderProgressCard([]);
    }

    // Initialize Notes tab & wire Skills to Master -> /notes/<topic-id>
    const initialRoute = parseRouteFromLocation();
    window.openNotesTopic = (topicId) => {
      switchTab('notes', true, topicId);
      if (window.NotesTab) {
        window.NotesTab.selectTopic(topicId, false);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.openTestTopic = (topicId) => {
      switchTab('tests', true, topicId);
      if (window.TestsTab) {
        window.TestsTab.openTopic(topicId, false);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (window.TestsTab && typeof window.TestsTab.init === 'function') {
      await window.TestsTab.init({
        sb,
        user,
        profile,
        assessments: assessments || [],
        initialTopicId: initialRoute.tab === 'tests' ? initialRoute.topicId : '',
        onNavigateUrl: (topicId) => {
          if (activeTab === 'tests') {
            const targetPath = topicId ? `/tests/${encodeURIComponent(topicId)}` : '/tests';
            if (window.location.pathname !== targetPath) {
              history.pushState(null, '', targetPath);
            }
          }
        }
      });
    }

    if (window.NotesChat && typeof window.NotesChat.init === 'function') {
      window.NotesChat.init({ sb });
    }

    if (window.NotesTab && typeof window.NotesTab.init === 'function') {
      await window.NotesTab.init({
        sb,
        user,
        profile,
        assessments: assessments || [],
        initialTopicId: initialRoute.tab === 'notes' ? initialRoute.topicId : '',
        onSelectTopicUrl: (topicId) => {
          if (activeTab === 'notes') {
            const targetPath = topicId ? `/notes/${encodeURIComponent(topicId)}` : '/notes';
            if (window.location.pathname !== targetPath) {
              history.pushState(null, '', targetPath);
            }
          }
        },
        onProgressChange: (topicId, newStatus) => {
          if (window.SkillsToMaster && typeof window.SkillsToMaster.setStatusLocally === 'function') {
            window.SkillsToMaster.setStatusLocally(topicId, newStatus);
          }
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
