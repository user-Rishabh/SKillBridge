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
    target: {
      title: 'Daily Target',
      description: 'Set your daily study goals and run Pomodoro focus sessions.'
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
    const params = new URLSearchParams(window.location.search);
    if (path === '/notes' || path.startsWith('/notes/')) {
      const topicId = path.startsWith('/notes/') ? decodeURIComponent(path.slice('/notes/'.length)) : '';
      return { tab: 'notes', topicId, videoId: '', myNotes: false };
    }
    if (path === '/tests' || path.startsWith('/tests/')) {
      const topicId = path.startsWith('/tests/') ? decodeURIComponent(path.slice('/tests/'.length)) : '';
      return { tab: 'tests', topicId, videoId: '', myNotes: false };
    }
    if (path === '/videos' || path.startsWith('/videos/')) {
      const topicId = path.startsWith('/videos/') ? decodeURIComponent(path.slice('/videos/'.length)) : '';
      const videoId = params.get('v') || '';
      return { tab: 'videos', topicId, videoId, myNotes: false };
    }
    if (path === '/my-notes') {
      return { tab: 'videos', topicId: '', videoId: '', myNotes: true };
    }
    if (path === '/placement' || path.startsWith('/placement/')) {
      const rest = path.startsWith('/placement/') ? path.slice('/placement/'.length).split('/').filter(Boolean) : [];
      const companySlug = rest[0] ? decodeURIComponent(rest[0]).toLowerCase() : '';
      const journeyMode = rest[1] === 'journey';
      return { tab: 'placement', topicId: '', videoId: '', myNotes: false, companySlug, journeyMode };
    }
    const hashTab = window.location.hash.replace('#', '').trim();
    return { tab: TABS[hashTab] ? hashTab : 'dashboard', topicId: '', videoId: '', myNotes: false };
  }

  // ── Tab Routing ─────────────────────────────────────────────
  function switchTab(tabKey, updateUrl = true, subTopicId = '', subVideoId = '') {
    if (activeTab === 'videos' && tabKey !== 'videos' && window.VideosTab && typeof window.VideosTab.flushSave === 'function') {
      window.VideosTab.flushSave();
    }

    const key = TABS[tabKey] ? tabKey : 'dashboard';
    activeTab = key;

    document.querySelectorAll('#sb-nav .sb-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === key);
    });

    const mobileTitle = document.getElementById('sb-mobile-tab-title');
    if (mobileTitle) mobileTitle.textContent = TABS[key].title;

    const dashView = document.getElementById('view-dashboard');
    const skillsView = document.getElementById('view-skills');
    const targetView = document.getElementById('view-target');
    const notesView = document.getElementById('view-notes');
    const testsView = document.getElementById('view-tests');
    const videosView = document.getElementById('view-videos');
    const placementView = document.getElementById('view-placement');
    const placeholderView = document.getElementById('view-placeholder');

    if (dashView) dashView.style.display = key === 'dashboard' ? 'block' : 'none';
    if (skillsView) skillsView.style.display = key === 'skills' ? 'block' : 'none';
    if (targetView) targetView.style.display = key === 'target' ? 'block' : 'none';
    if (notesView) notesView.style.display = key === 'notes' ? 'block' : 'none';
    if (testsView) testsView.style.display = key === 'tests' ? 'block' : 'none';
    if (videosView) videosView.style.display = key === 'videos' ? 'block' : 'none';
    if (placementView) placementView.style.display = key === 'placement' ? 'block' : 'none';

    if (key !== 'dashboard' && key !== 'skills' && key !== 'target' && key !== 'notes' && key !== 'tests' && key !== 'videos' && key !== 'placement') {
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
      } else if (key === 'videos') {
        let targetPath = subTopicId ? `/videos/${encodeURIComponent(subTopicId)}` : '/videos';
        if (subTopicId && subVideoId) targetPath += `?v=${encodeURIComponent(subVideoId)}`;
        if (window.location.pathname + window.location.search !== targetPath) {
          history.pushState(null, '', targetPath);
        }
      } else if (key === 'placement') {
        let targetPath = '/placement';
        if (subTopicId) targetPath += `/${encodeURIComponent(subTopicId)}`;
        if (subTopicId && subVideoId === 'journey') targetPath += '/journey';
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

    if (key === 'dashboard' && typeof window.refreshDashboardInsights === 'function') {
      window.refreshDashboardInsights();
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
        } else if (tab === 'videos') {
          switchTab('videos', true);
          if (window.VideosTab) window.VideosTab.openTopicOrVideo('', '', false);
        } else if (tab === 'placement') {
          switchTab('placement', true);
          if (window.PlacementTab) window.PlacementTab.openRoute({ slug: '', journey: false }, false);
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
      if (window.VideosTab) await window.VideosTab.flushSave();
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
      if (route.tab === 'videos' && window.VideosTab) {
        if (route.myNotes) window.VideosTab.openMyNotes(false);
        else window.VideosTab.openTopicOrVideo(route.topicId || '', route.videoId || '', false);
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

    const encTitle = document.getElementById('sb-encourage-title');
    if (encTitle) {
      encTitle.textContent = `Keep going, ${firstName}!`;
    }

    container.innerHTML = `
      <div class="sb-hero-top">
        <div>
          <h1 class="sb-greeting">Welcome back, ${escapeHtml(firstName)} 👋</h1>
          <p class="sb-greeting-sub">Here is your saved placement setup. You can update your goals anytime.</p>
        </div>
        <p class="sb-hero-quote">“Dream it. Prepare for it. Achieve it.”</p>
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
            <span class="sb-level-icon" aria-hidden="true">${LEVEL_ICONS[level] || ''}</span>
            <span class="sb-level-count">${skills.length}</span>
          </div>
          <div class="sb-level-name">${escapeHtml(level)}</div>
          <div class="sb-skill-tags">${tagsHtml}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `<div class="sb-level-groups">${html}</div>`;
  }

  // ── Topic Lookup Helper from topics_config.js ──────────────
  function findTopicMetaById(topicId) {
    const cfg = window.SKILL_TOPICS_CONFIG || {};
    for (const [skillName, topics] of Object.entries(cfg)) {
      const found = (topics || []).find(t => t.id === topicId);
      if (found) {
        return { topicId: found.id, title: found.title, skillName };
      }
    }
    return null;
  }

  function buildFlaggedItemHtml(item) {
    return `
      <div class="sb-improve-card-item">
        <div class="sb-improve-top">
          <div>
            <div class="sb-improve-topic">${escapeHtml(item.topicTitle)}</div>
            <div class="sb-improve-meta">${escapeHtml(item.skillName)}</div>
          </div>
          <span class="sb-pill sb-pill-amber">Last test: ${escapeHtml(item.correctCount)} of ${escapeHtml(item.totalQuestions)} correct</span>
        </div>
        <div class="sb-improve-actions">
          <a href="/notes/${encodeURIComponent(item.topicId)}" class="sb-espresso-mini sb-area-notes-link" data-topic-id="${escapeHtml(item.topicId)}">📖 Read Notes</a>
          <a href="/tests/${encodeURIComponent(item.topicId)}" class="sb-outline-mini sb-area-test-link" data-topic-id="${escapeHtml(item.topicId)}">↻ Retake Test</a>
        </div>
      </div>
    `;
  }

  function wireAreaLinks(container) {
    container.querySelectorAll('.sb-area-notes-link').forEach(link => {
      link.addEventListener('click', (e) => {
        const tid = link.dataset.topicId;
        if (tid && typeof window.openNotesTopic === 'function') {
          e.preventDefault();
          closeAreasModal();
          window.openNotesTopic(tid);
        }
      });
    });
    container.querySelectorAll('.sb-area-test-link').forEach(link => {
      link.addEventListener('click', (e) => {
        const tid = link.dataset.topicId;
        if (tid && typeof window.openTestTopic === 'function') {
          e.preventDefault();
          closeAreasModal();
          window.openTestTopic(tid);
        }
      });
    });
  }

  function openAreasModal(allFlagged) {
    const backdrop = document.getElementById('sb-areas-modal-backdrop');
    const list = document.getElementById('sb-areas-modal-list');
    if (!backdrop || !list) return;
    list.innerHTML = allFlagged.map(buildFlaggedItemHtml).join('');
    wireAreaLinks(list);
    backdrop.style.display = 'flex';
  }

  function closeAreasModal() {
    const backdrop = document.getElementById('sb-areas-modal-backdrop');
    if (backdrop) backdrop.style.display = 'none';
  }

  // ── Card 3: Areas to Improve (3 states + error) ─────────────
  function renderAreasToImproveCard({ totalAttempts = 0, topicsTested = 0, flagged = [], errorMsg = '' }) {
    const body = document.getElementById('card-areas-body');
    if (!body) return;

    if (errorMsg) {
      body.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon" aria-hidden="true">⚠️</div>
          <h3 class="sb-empty-title">Could not load test insights</h3>
          <p class="sb-empty-text">${escapeHtml(errorMsg)}</p>
        </div>
      `;
      return;
    }

    // State 1: No test attempts yet
    if (totalAttempts === 0) {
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

    // State 2: Attempts exist, nothing below 70%
    if (!Array.isArray(flagged) || flagged.length === 0) {
      const count = topicsTested || 0;
      body.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon" aria-hidden="true">✨</div>
          <h3 class="sb-empty-title">Nothing to improve right now</h3>
          <p class="sb-empty-text">Nothing to improve right now. Keep taking tests.</p>
          <span class="sb-pill sb-pill-blue">${count} ${count === 1 ? 'topic' : 'topics'} tested</span>
        </div>
      `;
      return;
    }

    // State 3: Flagged concepts exist (show up to 5 + View all modal if > 5)
    const visible = flagged.slice(0, 5);
    const viewAllHtml = flagged.length > 5
      ? `<div class="sb-view-all-row"><button type="button" class="sb-view-all-btn" id="sb-view-all-areas-btn">View all (${flagged.length}) →</button></div>`
      : '';

    body.innerHTML = `
      <div class="sb-improve-list">${visible.map(buildFlaggedItemHtml).join('')}</div>
      ${viewAllHtml}
    `;

    wireAreaLinks(body);
    document.getElementById('sb-view-all-areas-btn')?.addEventListener('click', () => {
      openAreasModal(flagged);
    });
  }

  // ── Card 4: Progress Card (Circular Ring + Bars) ─────────────
  function renderProgressCard(progressItems, overallPct = 0) {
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

    const pct = Math.max(0, Math.min(100, Math.round(overallPct)));
    const radius = 42;
    const circ = 2 * Math.PI * radius;
    const offset = circ - (pct / 100) * circ;

    const listHtml = progressItems.map(item => {
      const barPct = Math.max(4, Math.min(100, Math.round((item.ratio || 0) * 100)));
      return `
        <div class="sb-prog-metric">
          <div class="sb-prog-metric-top">
            <span class="sb-prog-metric-label">${escapeHtml(item.label)}</span>
            <span class="sb-prog-metric-val">${escapeHtml(item.value)}</span>
          </div>
          <div class="sb-prog-metric-sub">${escapeHtml(item.detail || '')}</div>
          <div class="sb-prog-track"><div class="sb-prog-fill" style="width: ${barPct}%;"></div></div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="sb-prog-layout">
        <div class="sb-prog-ring-wrap">
          <svg class="sb-prog-ring" width="110" height="110" viewBox="0 0 110 110" aria-hidden="true">
            <circle cx="55" cy="55" r="${radius}" fill="none" stroke="#EFE4D7" stroke-width="10"/>
            <circle cx="55" cy="55" r="${radius}" fill="none" stroke="#6B4226" stroke-width="10"
              stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
              transform="rotate(-90 55 55)"/>
          </svg>
          <div class="sb-prog-ring-text">
            <span class="sb-prog-ring-pct">${pct}%</span>
          </div>
          <div class="sb-prog-ring-caption">Overall Progress</div>
        </div>
        <div class="sb-prog-metrics-list">${listHtml}</div>
      </div>
    `;
  }

  // ── Route Guards & Init ─────────────────────────────────────
  async function initApp() {
    initNavigation();

    document.querySelectorAll('[data-go-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-go-tab');
        if (tab) setActiveTab(tab, true);
      });
    });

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
      renderAreasToImproveCard({ errorMsg: profErr.message });
      renderProgressCard([]);
      return;
    }

    if (!profile || profile.onboarding_completed !== true) {
      window.location.href = '/onboarding';
      return;
    }

    renderUserMenu(profile, user);
    renderHeaderCard(profile, user);

    // Wire View All modal close
    document.getElementById('sb-areas-modal-close')?.addEventListener('click', closeAreasModal);
    document.getElementById('sb-areas-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'sb-areas-modal-backdrop') closeAreasModal();
    });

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

    if (window.DailyTarget && typeof window.DailyTarget.init === 'function') {
      window.DailyTarget.init({ user });
    }

    // Track combined Progress card state (topic progress + tests taken/topics tested)
    let latestTopicStats = null;
    let latestTestStats = { testsTaken: 0, topicsTested: 0, totalTopics: 0 };

    const updateProgressDisplay = () => {
      const items = [];
      let overallPct = 0;
      const totalT = latestTopicStats?.totalTopics || latestTestStats.totalTopics || 0;
      if (latestTopicStats && latestTopicStats.hasAnyProgress) {
        const doneRatio = totalT > 0 ? latestTopicStats.doneTopics / totalT : 0;
        overallPct = Math.round(doneRatio * 100);
        items.push({
          label: 'Topics mastered',
          detail: latestTopicStats.learningTopics > 0 ? `${latestTopicStats.learningTopics} currently learning` : 'Keep going topic by topic',
          value: `${latestTopicStats.doneTopics} of ${latestTopicStats.totalTopics} done`,
          ratio: doneRatio
        });
      }
      if (latestTestStats.testsTaken > 0) {
        const testRatio = totalT > 0 ? latestTestStats.topicsTested / totalT : 0;
        if (overallPct === 0) overallPct = Math.round(testRatio * 100);
        items.push({
          label: 'Tests taken',
          detail: `${latestTestStats.topicsTested} of ${totalT} topics tested`,
          value: `${latestTestStats.testsTaken} ${latestTestStats.testsTaken === 1 ? 'attempt' : 'attempts'}`,
          ratio: testRatio
        });
      }
      renderProgressCard(items, overallPct);
    };

    const loadDashboardTestInsights = async () => {
      try {
        const [{ data: attemptRows, error: attErr }, { data: topicRows, error: rpcErr }] = await Promise.all([
          sb.from('test_attempts').select('id, topic_id').eq('user_id', user.id),
          sb.rpc('get_user_topic_areas_to_improve')
        ]);

        if (attErr) throw attErr;
        if (rpcErr) throw rpcErr;

        const totalAttempts = (attemptRows || []).length;
        const testedTopicIds = new Set((attemptRows || []).map(a => a.topic_id).filter(id => Boolean(findTopicMetaById(id))));
        latestTestStats = {
          testsTaken: totalAttempts,
          topicsTested: testedTopicIds.size,
          totalTopics: latestTopicStats?.totalTopics || 0
        };

        const flagged = (topicRows || [])
          .filter(row => Number(row.accuracy) < 70)
          .map(row => {
            const meta = findTopicMetaById(row.topic_id);
            if (!meta) return null; // skip safely if topic_id is missing from topics config
            return {
              topicId: meta.topicId,
              topicTitle: meta.title,
              skillName: meta.skillName,
              correctCount: Number(row.correct_count),
              totalQuestions: Number(row.total_questions),
              accuracy: Number(row.accuracy)
            };
          })
          .filter(Boolean);

        renderAreasToImproveCard({
          totalAttempts,
          topicsTested: testedTopicIds.size,
          flagged
        });
        updateProgressDisplay();
      } catch (err) {
        console.warn('Could not load dashboard test insights:', err);
        renderAreasToImproveCard({ errorMsg: err.message || 'Could not load test insights.' });
        updateProgressDisplay();
      }
    };

    if (window.SkillsToMaster && typeof window.SkillsToMaster.load === 'function') {
      const stats = await window.SkillsToMaster.load({
        sb,
        user,
        profile,
        assessments: assessments || [],
        onProgressChange: (nextStats, updatedTopicId, updatedStatus) => {
          latestTopicStats = nextStats;
          if (latestTestStats.totalTopics === 0 && nextStats?.totalTopics) {
            latestTestStats.totalTopics = nextStats.totalTopics;
          }
          updateProgressDisplay();
          if (updatedTopicId && window.NotesTab && typeof window.NotesTab.setStatusLocally === 'function') {
            window.NotesTab.setStatusLocally(updatedTopicId, updatedStatus);
          }
        }
      });
      latestTopicStats = stats;
      if (stats?.totalTopics) latestTestStats.totalTopics = stats.totalTopics;
    }

    window.refreshDashboardInsights = loadDashboardTestInsights;
    await loadDashboardTestInsights();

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

    window.openVideosTopic = (topicId, videoId = '') => {
      switchTab('videos', true, topicId, videoId);
      if (window.VideosTab) {
        window.VideosTab.openTopicOrVideo(topicId, videoId, false);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (window.VideosTab && typeof window.VideosTab.init === 'function') {
      await window.VideosTab.init({
        sb,
        user,
        profile,
        assessments: assessments || [],
        initialTopicId: initialRoute.tab === 'videos' ? initialRoute.topicId : '',
        initialVideoId: initialRoute.tab === 'videos' ? initialRoute.videoId : '',
        initialMyNotes: initialRoute.myNotes,
        onNavigateUrl: ({ topicId, videoId, myNotes }) => {
          if (activeTab !== 'videos') return;
          if (myNotes) {
            if (window.location.pathname !== '/my-notes') {
              history.pushState(null, '', '/my-notes');
            }
            return;
          }
          let targetPath = topicId ? `/videos/${encodeURIComponent(topicId)}` : '/videos';
          if (topicId && videoId) targetPath += `?v=${encodeURIComponent(videoId)}`;
          if (window.location.pathname + window.location.search !== targetPath) {
            history.pushState(null, '', targetPath);
          }
        }
      });
    }

    if (window.PlacementTab && typeof window.PlacementTab.init === 'function') {
      await window.PlacementTab.init({
        sb,
        user,
        initialSlug: initialRoute.tab === 'placement' ? initialRoute.companySlug : '',
        initialJourney: initialRoute.tab === 'placement' ? initialRoute.journeyMode : false,
        onNavigateUrl: ({ slug, journey }) => {
          if (activeTab !== 'placement') return;
          let targetPath = '/placement';
          if (slug) targetPath += `/${encodeURIComponent(slug)}`;
          if (slug && journey) targetPath += '/journey';
          if (window.location.pathname !== targetPath) {
            history.pushState(null, '', targetPath);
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
