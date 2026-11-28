/**
 * SkillBridge — Notes Tab
 * Left panel: Search + collapsible skills listing topics, note availability dot, and status.
 * Right panel: Notebook-style markdown reader, reading time, code copy, AI Ask placeholder,
 *              bottom status selector (user_topic_progress), and Previous / Next topic navigation.
 */

(function () {
  let state = {
    sb: null,
    user: null,
    profile: null,
    skills: [],          // [{ name, group, topics: [...] }]
    flatTopics: [],      // ordered flat list of all topics for Prev/Next
    progressMap: {},     // { [topicId]: 'Not started' | 'Learning' | 'Done' }
    expandedGroups: {},  // { [skillName]: boolean }
    selectedSkillName: '',
    searchQuery: '',
    selectedTopicId: '',
    onProgressChange: null,
    onSelectTopicUrl: null
  };

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  function setNotesDrawerOpen(open) {
    const panel = document.getElementById('notes-left-panel');
    const backdrop = document.getElementById('notes-drawer-backdrop');
    if (panel) panel.classList.toggle('open', open);
    if (backdrop) backdrop.classList.toggle('open', open);
  }

  function buildSkillAndTopicList(role, assessments) {
    const roleCfg = (window.ROLE_SKILLS_CONFIG || {})[role];
    const topicsCfg = window.SKILL_TOPICS_CONFIG || {};
    const skills = [];

    if (roleCfg) {
      [...(roleCfg.core || []), ...(roleCfg.goodToHave || [])].forEach(s => {
        const topics = topicsCfg[s.name] || [];
        if (topics.length > 0) {
          skills.push({ name: s.name, topics });
        }
      });
    } else if (Array.isArray(assessments)) {
      assessments.forEach(a => {
        const topics = topicsCfg[a.skill_name] || [];
        if (topics.length > 0) {
          skills.push({ name: a.skill_name, topics });
        }
      });
    }

    const flatTopics = [];
    skills.forEach(s => {
      s.topics.forEach(t => flatTopics.push(t));
    });

    return { skills, flatTopics };
  }

  function statusPillClass(status) {
    if (status === 'Done') return 'sb-pill-lime';
    if (status === 'Learning') return 'sb-pill-blue';
    return 'sb-pill-amber';
  }

  function setWorkspaceVisible(showWorkspace) {
    const picker = document.getElementById('notes-skill-picker');
    const workspace = document.getElementById('notes-workspace');
    if (picker) picker.style.display = showWorkspace ? 'none' : 'flex';
    if (workspace) workspace.style.display = showWorkspace ? 'block' : 'none';
  }

  function getSkillIconSvg(skillName) {
    const n = String(skillName || '').toLowerCase();
    if (n.includes('sql') || n.includes('database')) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>';
    }
    if (n.includes('object-oriented') || n.includes('oop') || n.includes('python')) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>';
    }
    if (n.includes('data structure') || n.includes('algorithm') || n.includes('visualization') || n.includes('statistics')) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>';
    }
    if (n.includes('operating') || n.includes('dbms') || n.includes('etl')) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
    }
    if (n.includes('network')) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><circle cx="5" cy="19" r="2"/><line x1="14.1" y1="9.9" x2="17.6" y2="6.4"/><line x1="9.9" y1="9.9" x2="6.4" y2="6.4"/><line x1="14.1" y1="14.1" x2="17.6" y2="17.6"/><line x1="9.9" y1="14.1" x2="6.4" y2="17.6"/></svg>';
    }
    if (n.includes('system') || n.includes('git') || n.includes('excel')) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
    }
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>';
  }

  let pickerFilter = 'all';
  let pickerQuery = '';

  function renderPickerCards() {
    const grid = document.getElementById('notes-picker-grid');
    if (!grid) return;

    const q = pickerQuery.trim().toLowerCase();
    const roleCfg = (window.ROLE_SKILLS_CONFIG || {})[state.profile?.target_role || state.profile?.goal || ''];
    const coreSet = new Set((roleCfg?.core || []).map(s => s.name));

    const filtered = state.skills.filter(skill => {
      const readyCount = skill.topics.filter(t => window.NotesLoader?.hasNoteFile(t.id)).length;
      if (pickerFilter === 'core' && !coreSet.has(skill.name)) return false;
      if (pickerFilter === 'good' && coreSet.has(skill.name)) return false;
      if (pickerFilter === 'ready' && readyCount === 0) return false;

      if (q) {
        const inName = skill.name.toLowerCase().includes(q);
        const inTopics = skill.topics.some(t => t.title.toLowerCase().includes(q));
        if (!inName && !inTopics) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <article class="sb-card" style="grid-column: 1 / -1;">
          <div class="sb-empty-state">
            <p class="sb-empty-text">No skills match your filter.</p>
          </div>
        </article>
      `;
      return;
    }

    grid.innerHTML = filtered.map(skill => {
      const totalTopics = skill.topics.length;
      const readyNotes = skill.topics.filter(t => window.NotesLoader?.hasNoteFile(t.id)).length;
      const doneCount = skill.topics.filter(t => state.progressMap[t.id] === 'Done').length;
      const previewText = skill.topics.slice(0, 3).map(t => t.title).join(', ') + (totalTopics > 3 ? '...' : '');

      return `
        <button type="button" class="sb-card np-skill-card" data-skill-name="${escapeHtml(skill.name)}">
          <div class="np-skill-icon" aria-hidden="true">${getSkillIconSvg(skill.name)}</div>
          <div class="np-skill-body">
            <div class="np-skill-top">
              <h2 class="np-skill-title">${escapeHtml(skill.name)}</h2>
              <span class="np-skill-arrow" aria-hidden="true">→</span>
            </div>
            <p class="np-skill-preview">${escapeHtml(previewText)}</p>
            <div class="np-skill-meta">
              <span>${totalTopics} topics</span>
              <span>|</span>
              <span>${doneCount} of ${totalTopics} done</span>
              <span class="sb-pill ${readyNotes > 0 ? 'sb-pill-lime' : 'sb-pill-amber'}" style="font-size: 10.5px; padding: 2px 8px;">
                ${readyNotes > 0 ? `${readyNotes} notes ready` : 'Coming soon'}
              </span>
            </div>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.np-skill-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const skillName = btn.dataset.skillName || '';
        const skillObj = state.skills.find(s => s.name === skillName);
        if (!skillObj) return;
        state.selectedSkillName = skillName;
        state.expandedGroups[skillName] = true;
        const firstTopic = skillObj.topics.find(t => window.NotesLoader?.hasNoteFile(t.id)) || skillObj.topics[0];
        if (firstTopic) {
          selectTopic(firstTopic.id, true);
        }
      });
    });
  }

  function showSkillPicker(pushUrl = false) {
    state.selectedSkillName = '';
    state.selectedTopicId = '';
    state.searchQuery = '';
    const searchInput = document.getElementById('notes-search-input');
    if (searchInput) searchInput.value = '';
    setWorkspaceVisible(false);

    if (pushUrl && typeof state.onSelectTopicUrl === 'function') {
      state.onSelectTopicUrl('');
    }

    const picker = document.getElementById('notes-skill-picker');
    if (!picker) return;

    if (state.skills.length === 0) {
      picker.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">📝</div>
            <h2 class="sb-empty-title">No notes topics available yet</h2>
            <p class="sb-empty-text">Notes are currently available for Software Developer and Data Analyst.</p>
          </div>
        </article>
      `;
      return;
    }

    picker.innerHTML = `
      <article class="sb-card np-hero-banner">
        <div class="np-hero-left">
          <div class="np-hero-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
          </div>
          <div>
            <h1 class="np-hero-title">Study Notes</h1>
            <p class="np-hero-sub">Access your placement notes organized by skill and topic.</p>
          </div>
        </div>
        <div class="np-hero-actions">
          <input
            type="search"
            id="notes-picker-search"
            class="np-hero-search"
            placeholder="Search notes..."
            value="${escapeHtml(pickerQuery)}"
            aria-label="Search skills or topics"
          >
          <button type="button" class="np-ask-ai-cta" id="notes-picker-ask-ai-btn">
            ✨ Ask AI
          </button>
        </div>
      </article>

      <div class="np-filter-bar" role="group" aria-label="Filter skills">
        <button type="button" class="np-filter-chip ${pickerFilter === 'all' ? 'active' : ''}" data-filter="all">All Skills</button>
        <button type="button" class="np-filter-chip ${pickerFilter === 'core' ? 'active' : ''}" data-filter="core">Core Subjects</button>
        <button type="button" class="np-filter-chip ${pickerFilter === 'good' ? 'active' : ''}" data-filter="good">Good to have</button>
        <button type="button" class="np-filter-chip ${pickerFilter === 'ready' ? 'active' : ''}" data-filter="ready">Notes Ready</button>
      </div>

      <div id="notes-picker-grid" class="ts-skill-grid"></div>
    `;

    document.getElementById('notes-picker-ask-ai-btn')?.addEventListener('click', () => {
      if (window.NotesChat && typeof window.NotesChat.open === 'function') {
        window.NotesChat.open({ scope: 'all' });
      }
    });

    const pSearch = document.getElementById('notes-picker-search');
    pSearch?.addEventListener('input', () => {
      pickerQuery = pSearch.value || '';
      renderPickerCards();
    });

    picker.querySelectorAll('.np-filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        pickerFilter = chip.dataset.filter || 'all';
        picker.querySelectorAll('.np-filter-chip').forEach(c => c.classList.toggle('active', c === chip));
        renderPickerCards();
      });
    });

    renderPickerCards();
  }

  function renderLeftPanel() {
    const container = document.getElementById('notes-topic-groups');
    if (!container) return;

    const q = state.searchQuery.trim().toLowerCase();

    if (state.skills.length === 0) {
      container.innerHTML = `
        <div class="sb-empty-state" style="padding: 18px;">
          <p class="sb-empty-text">No topics available for your target role yet.</p>
        </div>
      `;
      return;
    }

    let matchCount = 0;
    container.innerHTML = '';

    const skillsToShow = state.selectedSkillName
      ? state.skills.filter(s => s.name === state.selectedSkillName)
      : state.skills;

    skillsToShow.forEach(skill => {
      const filteredTopics = q
        ? skill.topics.filter(t => t.title.toLowerCase().includes(q))
        : skill.topics;

      if (filteredTopics.length === 0) return;
      matchCount += filteredTopics.length;

      const isExpanded = q ? true : Boolean(state.expandedGroups[skill.name]);

      const groupEl = document.createElement('div');
      groupEl.className = 'nt-group';

      const headerBtn = document.createElement('button');
      headerBtn.type = 'button';
      headerBtn.className = 'nt-group-header';
      headerBtn.setAttribute('aria-expanded', String(isExpanded));
      headerBtn.innerHTML = `
        <span class="nt-group-title">${escapeHtml(skill.name)}</span>
        <span class="nt-group-chevron">${isExpanded ? '▲' : '▼'}</span>
      `;
      headerBtn.addEventListener('click', () => {
        state.expandedGroups[skill.name] = !state.expandedGroups[skill.name];
        renderLeftPanel();
      });

      groupEl.appendChild(headerBtn);

      if (isExpanded) {
        const listEl = document.createElement('div');
        listEl.className = 'nt-topic-list';

        filteredTopics.forEach(topic => {
          const isActive = topic.id === state.selectedTopicId;
          const hasNote = window.NotesLoader?.hasNoteFile(topic.id);
          const status = state.progressMap[topic.id] || 'Not started';

          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className = `nt-topic-btn${isActive ? ' active' : ''}`;
          itemBtn.innerHTML = `
            <div class="nt-topic-btn-top">
              <span class="nt-note-dot ${hasNote ? 'available' : 'pending'}" title="${hasNote ? 'Notes available' : 'Notes coming soon'}">
                ${hasNote ? '✓' : '•'}
              </span>
              <span class="nt-topic-btn-title">${escapeHtml(topic.title)}</span>
            </div>
            <span class="sb-pill ${statusPillClass(status)} nt-status-mini">${escapeHtml(status)}</span>
          `;

          itemBtn.addEventListener('click', () => {
            selectTopic(topic.id, true);
            setNotesDrawerOpen(false);
          });

          listEl.appendChild(itemBtn);
        });

        groupEl.appendChild(listEl);
      }

      container.appendChild(groupEl);
    });

    if (matchCount === 0) {
      container.innerHTML = `
        <div class="sb-empty-state" style="padding: 18px;">
          <p class="sb-empty-text">No topics match "${escapeHtml(state.searchQuery)}".</p>
        </div>
      `;
    }
  }

  function renderReaderLoading() {
    const reader = document.getElementById('notes-reader-card');
    if (!reader) return;
    reader.innerHTML = `
      <div class="sb-skeleton sb-skel-title"></div>
      <div class="sb-skeleton sb-skel-line" style="width: 40%;"></div>
      <div class="sb-skeleton sb-skel-box" style="height: 220px; margin-top: 18px;"></div>
    `;
  }

  function findTopicById(topicId) {
    return state.flatTopics.find(t => t.id === topicId) || null;
  }

  function wireCopyButtons(container) {
    container.querySelectorAll('.md-copy-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const raw = btn.getAttribute('data-copy-code') || '';
        try {
          await navigator.clipboard.writeText(raw);
          btn.textContent = 'Copied ✓';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        } catch (err) {
          btn.textContent = 'Copy failed';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        }
      });
    });
  }

  function renderReaderFooter(topic) {
    const idx = state.flatTopics.findIndex(t => t.id === topic.id);
    const prevTopic = idx > 0 ? state.flatTopics[idx - 1] : null;
    const nextTopic = idx >= 0 && idx < state.flatTopics.length - 1 ? state.flatTopics[idx + 1] : null;
    const currentStatus = state.progressMap[topic.id] || 'Not started';
    const hasTest = window.TestsTab && typeof window.TestsTab.hasTestFile === 'function'
      ? window.TestsTab.hasTestFile(topic.id)
      : false;
    const hasVideos = window.VideosTab && typeof window.VideosTab.hasVideosForTopic === 'function'
      ? window.VideosTab.hasVideosForTopic(topic.id)
      : false;

    return `
      <div class="nt-reader-footer">
        <div class="nt-footer-status">
          <label for="nt-bottom-status-select" class="nt-footer-label">Topic status</label>
          <select id="nt-bottom-status-select" class="stm-status-select">
            <option value="Not started" ${currentStatus === 'Not started' ? 'selected' : ''}>Not started</option>
            <option value="Learning" ${currentStatus === 'Learning' ? 'selected' : ''}>Learning</option>
            <option value="Done" ${currentStatus === 'Done' ? 'selected' : ''}>Done</option>
          </select>
        </div>

        <div class="nt-footer-nav">
          ${
            hasVideos
              ? `<a href="/videos/${encodeURIComponent(topic.id)}" class="nt-nav-btn nt-watch-videos-link" id="nt-watch-videos-btn" style="text-decoration: none;">Watch videos</a>`
              : ''
          }
          ${
            hasTest
              ? `<a href="/tests/${encodeURIComponent(topic.id)}" class="sb-btn nt-take-test-link" id="nt-take-test-btn" style="padding: 9px 14px; font-size: 13px;">Take test →</a>`
              : `<button type="button" class="nt-nav-btn" disabled title="Test coming soon">Test coming soon</button>`
          }
          <button type="button" class="nt-nav-btn" id="nt-prev-btn" ${prevTopic ? '' : 'disabled'}>
            ← Previous
          </button>
          <button type="button" class="nt-nav-btn" id="nt-next-btn" ${nextTopic ? '' : 'disabled'}>
            Next →
          </button>
        </div>
      </div>
    `;
  }

  function wireReaderFooter(topic) {
    const idx = state.flatTopics.findIndex(t => t.id === topic.id);
    const prevTopic = idx > 0 ? state.flatTopics[idx - 1] : null;
    const nextTopic = idx >= 0 && idx < state.flatTopics.length - 1 ? state.flatTopics[idx + 1] : null;

    document.getElementById('nt-watch-videos-btn')?.addEventListener('click', (e) => {
      if (typeof window.openVideosTopic === 'function') {
        e.preventDefault();
        window.openVideosTopic(topic.id);
      }
    });

    document.getElementById('nt-take-test-btn')?.addEventListener('click', (e) => {
      if (typeof window.openTestTopic === 'function') {
        e.preventDefault();
        window.openTestTopic(topic.id);
      }
    });

    document.getElementById('nt-prev-btn')?.addEventListener('click', () => {
      if (prevTopic) selectTopic(prevTopic.id, true);
    });

    document.getElementById('nt-next-btn')?.addEventListener('click', () => {
      if (nextTopic) selectTopic(nextTopic.id, true);
    });

    const selectEl = document.getElementById('nt-bottom-status-select');
    selectEl?.addEventListener('change', async () => {
      await updateTopicStatus(topic.id, selectEl.value, selectEl);
    });
  }

  async function updateTopicStatus(topicId, newStatus, selectEl) {
    if (!state.sb || !state.user) return;
    const prev = state.progressMap[topicId] || 'Not started';
    state.progressMap[topicId] = newStatus;
    if (selectEl) selectEl.disabled = true;
    renderLeftPanel();

    try {
      const { error } = await state.sb
        .from('user_topic_progress')
        .upsert(
          {
            user_id: state.user.id,
            topic_id: topicId,
            status: newStatus,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'user_id,topic_id' }
        );

      if (error) throw error;
      if (selectEl) selectEl.disabled = false;

      if (typeof state.onProgressChange === 'function') {
        state.onProgressChange(topicId, newStatus);
      }
    } catch (err) {
      console.error('Failed to update topic status from Notes:', err);
      state.progressMap[topicId] = prev;
      if (selectEl) {
        selectEl.value = prev;
        selectEl.disabled = false;
      }
      renderLeftPanel();
      alert(`Could not save status: ${err.message}`);
    }
  }

  async function selectTopic(topicId, pushUrl = false) {
    const reader = document.getElementById('notes-reader-card');
    if (!reader) return;

    if (state.flatTopics.length === 0) {
      reader.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">📝</div>
          <h2 class="sb-empty-title">No notes topics available yet</h2>
          <p class="sb-empty-text">Detailed topics and notes are currently ready for Software Developer and Data Analyst.</p>
        </div>
      `;
      return;
    }

    const topic = findTopicById(topicId);
    if (!topic) {
      setWorkspaceVisible(true);
      state.selectedTopicId = '';
      renderLeftPanel();
      reader.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">🔍</div>
          <h2 class="sb-empty-title">Topic not found</h2>
          <p class="sb-empty-text">We couldn't find a topic with id "${escapeHtml(topicId)}". Choose a topic from the list to start reading.</p>
          <button type="button" class="sb-btn" id="nt-pick-first-btn">Open first available note</button>
        </div>
      `;
      document.getElementById('nt-pick-first-btn')?.addEventListener('click', () => {
        const firstWithNote = state.flatTopics.find(t => window.NotesLoader?.hasNoteFile(t.id)) || state.flatTopics[0];
        if (firstWithNote) selectTopic(firstWithNote.id, true);
      });
      return;
    }

    setWorkspaceVisible(true);
    state.selectedSkillName = topic.skillName;
    state.selectedTopicId = topic.id;
    state.expandedGroups[topic.skillName] = true;
    renderLeftPanel();

    if (window.NotesChat && typeof window.NotesChat.setCurrentTopic === 'function') {
      window.NotesChat.setCurrentTopic({
        id: topic.id,
        title: topic.title,
        skillName: topic.skillName
      });
    }

    if (pushUrl && typeof state.onSelectTopicUrl === 'function') {
      state.onSelectTopicUrl(topic.id);
    }

    renderReaderLoading();
    const result = await window.NotesLoader.loadNoteByTopicId(topic.id);

    // Guard against race condition if user clicked another topic while loading
    if (state.selectedTopicId !== topic.id) return;

    if (result.status === 'error') {
      reader.innerHTML = `
        <div class="sb-empty-state">
          <div class="sb-empty-icon">⚠️</div>
          <h2 class="sb-empty-title">Could not load note</h2>
          <p class="sb-empty-text">${escapeHtml(result.error)}</p>
          <button type="button" class="sb-btn" id="nt-retry-note-btn">Try again</button>
        </div>
      `;
      document.getElementById('nt-retry-note-btn')?.addEventListener('click', () => {
        selectTopic(topic.id, false);
      });
      return;
    }

    if (result.status === 'missing') {
      reader.innerHTML = `
        <div class="nt-reader-header">
          <div class="nt-reader-pills">
            <span class="sb-pill sb-pill-purple">${escapeHtml(topic.skillName)}</span>
            <span class="sb-pill sb-pill-amber">Notes coming soon</span>
          </div>
          <h1 class="nt-reader-title">${escapeHtml(topic.title)}</h1>
          <p class="nt-reader-desc">${escapeHtml(topic.description)}</p>
        </div>
        <div class="sb-empty-state" style="margin: 20px 0;">
          <div class="sb-empty-icon">✍️</div>
          <h2 class="sb-empty-title">Notes coming soon</h2>
          <p class="sb-empty-text">We are writing original placement notes for this topic. All SQL topics are already available to read.</p>
        </div>
        ${renderReaderFooter(topic)}
      `;
      wireReaderFooter(topic);
      return;
    }

    const { note } = result;
    const htmlBody = window.NotesLoader.renderMarkdownToHtml(note.body);

    reader.innerHTML = `
      <div class="nt-reader-header">
        <div class="nt-reader-top-row">
          <div class="nt-reader-pills">
            <span class="sb-pill sb-pill-purple">${escapeHtml(note.frontmatter.skill || topic.skillName)}</span>
            <span class="sb-pill sb-pill-blue">⏱️ ${note.readingMinutes} min read</span>
          </div>
          <button type="button" class="nt-ask-ai-btn nt-ask-ai-btn-enabled" id="nt-reader-ask-ai-btn">
            ✨ Ask AI about this topic
          </button>
        </div>
        <h1 class="nt-reader-title">${escapeHtml(note.frontmatter.title || topic.title)}</h1>
      </div>

      <div class="nt-markdown-body">
        ${htmlBody}
      </div>

      ${renderReaderFooter(topic)}
    `;

    wireCopyButtons(reader);
    wireReaderFooter(topic);

    document.getElementById('nt-reader-ask-ai-btn')?.addEventListener('click', () => {
      if (window.NotesChat && typeof window.NotesChat.open === 'function') {
        window.NotesChat.open({
          scope: 'topic',
          topic: { id: topic.id, title: topic.title, skillName: topic.skillName }
        });
      }
    });
  }

  function wireStaticControls() {
    const searchInput = document.getElementById('notes-search-input');
    if (searchInput && !searchInput.dataset.wired) {
      searchInput.dataset.wired = '1';
      searchInput.addEventListener('input', () => {
        state.searchQuery = searchInput.value || '';
        renderLeftPanel();
      });
    }

    const openBtn = document.getElementById('notes-open-drawer-btn');
    if (openBtn && !openBtn.dataset.wired) {
      openBtn.dataset.wired = '1';
      openBtn.addEventListener('click', () => setNotesDrawerOpen(true));
    }

    const closeBtn = document.getElementById('notes-close-drawer-btn');
    if (closeBtn && !closeBtn.dataset.wired) {
      closeBtn.dataset.wired = '1';
      closeBtn.addEventListener('click', () => setNotesDrawerOpen(false));
    }

    const backdrop = document.getElementById('notes-drawer-backdrop');
    if (backdrop && !backdrop.dataset.wired) {
      backdrop.dataset.wired = '1';
      backdrop.addEventListener('click', () => setNotesDrawerOpen(false));
    }

    const backSkillsBtn = document.getElementById('notes-all-skills-btn');
    if (backSkillsBtn && !backSkillsBtn.dataset.wired) {
      backSkillsBtn.dataset.wired = '1';
      backSkillsBtn.addEventListener('click', () => {
        setNotesDrawerOpen(false);
        showSkillPicker(true);
      });
    }

    const mobileBackSkillsBtn = document.getElementById('notes-mobile-all-skills-btn');
    if (mobileBackSkillsBtn && !mobileBackSkillsBtn.dataset.wired) {
      mobileBackSkillsBtn.dataset.wired = '1';
      mobileBackSkillsBtn.addEventListener('click', () => {
        showSkillPicker(true);
      });
    }
  }

  async function init({ sb, user, profile, assessments, initialTopicId, onProgressChange, onSelectTopicUrl }) {
    state.sb = sb;
    state.user = user;
    state.profile = profile;
    state.onProgressChange = onProgressChange;
    state.onSelectTopicUrl = onSelectTopicUrl;

    wireStaticControls();

    const role = profile?.target_role || profile?.goal || '';
    const { skills, flatTopics } = buildSkillAndTopicList(role, assessments);
    state.skills = skills;
    state.flatTopics = flatTopics;

    if (skills.length > 0 && Object.keys(state.expandedGroups).length === 0) {
      const sqlSkill = skills.find(s => s.name.startsWith('SQL')) || skills[0];
      state.expandedGroups[sqlSkill.name] = true;
    }

    try {
      const { data: progressRows } = await sb
        .from('user_topic_progress')
        .select('topic_id, status')
        .eq('user_id', user.id);

      state.progressMap = {};
      (progressRows || []).forEach(r => {
        state.progressMap[r.topic_id] = r.status;
      });
    } catch (err) {
      console.warn('Could not load topic progress in Notes:', err);
    }

    if (initialTopicId) {
      await selectTopic(initialTopicId, false);
    } else {
      showSkillPicker(false);
    }
  }

  function setStatusLocally(topicId, status) {
    state.progressMap[topicId] = status;
    renderLeftPanel();
    if (state.selectedTopicId === topicId) {
      const sel = document.getElementById('nt-bottom-status-select');
      if (sel) sel.value = status;
    }
  }

  window.NotesTab = {
    init,
    selectTopic,
    showSkillPicker,
    setStatusLocally
  };
})();
