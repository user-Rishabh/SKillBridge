/**
 * SkillBridge — Videos Tab, YouTube IFrame Player & TipTap Rich-Text Notepad
 * Routes: /videos, /videos/<topic-id>, /videos/<topic-id>?v=<video-id>, /my-notes
 */

(function () {
  let tiptapModules = null;
  let ytApiPromise = null;

  let state = {
    sb: null,
    user: null,
    profile: null,
    skills: [],
    flatTopics: [],
    videos: [],              // loaded from /content/videos.json
    videosByTopic: {},       // { [topicId]: [videoObj...] }
    expandedGroups: {},
    selectedSkillName: '',
    pickerFilter: 'all',
    pickerQuery: '',
    searchQuery: '',
    activeTopicId: '',
    activeVideoId: '',
    myNotesOpen: false,
    myNotesSearch: '',
    myNotesTopicFilter: '',
    allNotes: [],
    // Notepad state
    editor: null,
    currentNoteId: null,
    currentNoteTitle: 'Untitled note',
    saveStatus: 'Saved',     // 'Saved' | 'Saving...' | 'Unsaved' | 'Error'
    saveTimer: null,
    isDirty: false,
    // Player state
    ytPlayer: null,
    ytError: false,
    onNavigateUrl: null
  };

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function hasVideosForTopic(topicId) {
    return (state.videosByTopic[String(topicId || '').trim()] || []).length > 0;
  }

  function setVideosDrawerOpen(open) {
    const panel = document.getElementById('videos-left-panel');
    const backdrop = document.getElementById('videos-drawer-backdrop');
    if (panel) panel.classList.toggle('open', open);
    if (backdrop) backdrop.classList.toggle('open', open);
  }

  function setWorkspaceVisible(showWorkspace, fullWidthMode = false) {
    const picker = document.getElementById('videos-skill-picker');
    const workspace = document.getElementById('videos-workspace');
    if (picker) picker.style.display = showWorkspace ? 'none' : 'flex';
    if (workspace) {
      workspace.style.display = showWorkspace ? 'block' : 'none';
      workspace.classList.toggle('vd-player-mode', Boolean(showWorkspace && fullWidthMode));
    }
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

  function renderVideosPickerCards() {
    const grid = document.getElementById('videos-picker-grid');
    if (!grid) return;

    const q = state.pickerQuery.trim().toLowerCase();
    const roleCfg = (window.ROLE_SKILLS_CONFIG || {})[state.profile?.target_role || state.profile?.goal || ''];
    const coreSet = new Set((roleCfg?.core || []).map(s => s.name));

    const filtered = state.skills.filter(skill => {
      const videoCount = skill.topics.reduce((acc, t) => acc + (state.videosByTopic[t.id] || []).length, 0);
      if (state.pickerFilter === 'core' && !coreSet.has(skill.name)) return false;
      if (state.pickerFilter === 'good' && coreSet.has(skill.name)) return false;
      if (state.pickerFilter === 'ready' && videoCount === 0) return false;

      if (q) {
        const inName = skill.name.toLowerCase().includes(q);
        const inTopic = skill.topics.some(t => t.title.toLowerCase().includes(q));
        return inName || inTopic;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <article class="sb-card" style="grid-column: 1 / -1;">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🎬</div>
            <h2 class="sb-empty-title">No matching skills</h2>
            <p class="sb-empty-text">Try a different filter or search query.</p>
          </div>
        </article>
      `;
      return;
    }

    grid.innerHTML = filtered.map(skill => {
      const total = skill.topics.length;
      const videoCount = skill.topics.reduce((acc, t) => acc + (state.videosByTopic[t.id] || []).length, 0);
      const preview = skill.topics.slice(0, 3).map(t => t.title).join(', ') + (total > 3 ? ' and more...' : '');

      return `
        <button type="button" class="sb-card np-skill-card" data-skill="${escapeHtml(skill.name)}">
          <div class="np-skill-icon">${getSkillIconSvg(skill.name)}</div>
          <div class="np-skill-body">
            <div class="np-skill-top">
              <h3 class="np-skill-title">${escapeHtml(skill.name)}</h3>
              <span class="np-skill-arrow">→</span>
            </div>
            <p class="np-skill-preview">${escapeHtml(preview)}</p>
            <div class="np-skill-meta">
              <span class="sb-pill sb-pill-peach">🎬 ${total} ${total === 1 ? 'topic' : 'topics'}</span>
              <span class="sb-pill ${videoCount > 0 ? 'sb-pill-blue' : 'sb-pill-amber'}">${videoCount} ${videoCount === 1 ? 'video' : 'videos'}</span>
            </div>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.np-skill-card').forEach(card => {
      card.addEventListener('click', () => {
        const skillName = card.dataset.skill;
        const skill = state.skills.find(s => s.name === skillName);
        if (!skill || skill.topics.length === 0) return;

        state.selectedSkillName = skill.name;
        state.expandedGroups = { [skill.name]: true };
        const firstWithVideo = skill.topics.find(t => hasVideosForTopic(t.id));
        const targetTopic = firstWithVideo || skill.topics[0];
        openTopicOrVideo(targetTopic.id, '', true);
      });
    });
  }

  function showSkillPicker() {
    destroyYouTubePlayer();
    destroyEditor();
    setWorkspaceVisible(false, false);

    const picker = document.getElementById('videos-skill-picker');
    if (!picker) return;

    picker.innerHTML = `
      <div class="sb-card np-hero-banner">
        <div class="np-hero-left">
          <div class="np-hero-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
          </div>
          <div>
            <h1 class="np-hero-title">Video Library</h1>
            <p class="np-hero-sub">Pick a skill, watch curated lessons, and take timestamped notes.</p>
          </div>
        </div>
        <div class="np-hero-actions">
          <input type="search" id="videos-picker-search" class="np-hero-search" placeholder="Search skills or topics..." value="${escapeHtml(state.pickerQuery)}" aria-label="Search video skills">
          <button type="button" id="videos-picker-mynotes-btn" class="np-ask-ai-cta">
            📒 My notes (${state.allNotes.length})
          </button>
        </div>
      </div>

      <div class="np-filter-bar">
        <button type="button" class="np-filter-chip ${state.pickerFilter === 'all' ? 'active' : ''}" data-filter="all">All Skills</button>
        <button type="button" class="np-filter-chip ${state.pickerFilter === 'core' ? 'active' : ''}" data-filter="core">Core Subjects</button>
        <button type="button" class="np-filter-chip ${state.pickerFilter === 'good' ? 'active' : ''}" data-filter="good">Good to Have</button>
        <button type="button" class="np-filter-chip ${state.pickerFilter === 'ready' ? 'active' : ''}" data-filter="ready">With Videos</button>
      </div>

      <div id="videos-picker-grid" class="ts-skill-grid"></div>
    `;

    document.getElementById('videos-picker-search')?.addEventListener('input', (e) => {
      state.pickerQuery = e.target.value || '';
      renderVideosPickerCards();
    });

    document.getElementById('videos-picker-mynotes-btn')?.addEventListener('click', () => {
      openMyNotes(true);
    });

    picker.querySelectorAll('.np-filter-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pickerFilter = btn.dataset.filter || 'all';
        picker.querySelectorAll('.np-filter-chip').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        renderVideosPickerCards();
      });
    });

    renderVideosPickerCards();
  }

  // ── Load /content/videos.json ───────────────────────────────
  async function loadVideosConfig() {
    try {
      const res = await fetch('/content/videos.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : (Array.isArray(data?.videos) ? data.videos : []);
      state.videos = list.filter(v => v && v.id && v.topic_id && v.youtube_id);
    } catch (err) {
      console.warn('Could not load /content/videos.json:', err);
      state.videos = [];
    }

    const grouped = {};
    state.videos.forEach(v => {
      if (!grouped[v.topic_id]) grouped[v.topic_id] = [];
      grouped[v.topic_id].push(v);
    });
    state.videosByTopic = grouped;
  }

  function buildSkillAndTopicList(role, assessments) {
    const roleCfg = (window.ROLE_SKILLS_CONFIG || {})[role];
    const topicsCfg = window.SKILL_TOPICS_CONFIG || {};
    const skills = [];

    if (roleCfg) {
      [...(roleCfg.core || []), ...(roleCfg.goodToHave || [])].forEach(s => {
        const topics = topicsCfg[s.name] || [];
        if (topics.length > 0) skills.push({ name: s.name, topics });
      });
    } else if (Array.isArray(assessments)) {
      assessments.forEach(a => {
        const topics = topicsCfg[a.skill_name] || [];
        if (topics.length > 0) skills.push({ name: a.skill_name, topics });
      });
    }

    const flatTopics = [];
    skills.forEach(s => s.topics.forEach(t => flatTopics.push(t)));
    return { skills, flatTopics };
  }

  // ── YouTube IFrame API (youtube-nocookie.com) ───────────────
  function ensureYouTubeAPI() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytApiPromise) return ytApiPromise;

    ytApiPromise = new Promise((resolve) => {
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevCallback === 'function') prevCallback();
        resolve();
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => resolve(); // fail gracefully if offline
      document.head.appendChild(tag);
    });

    return ytApiPromise;
  }

  function destroyYouTubePlayer() {
    if (state.ytPlayer && typeof state.ytPlayer.destroy === 'function') {
      try {
        state.ytPlayer.destroy();
      } catch (e) {
        // ignore
      }
    }
    state.ytPlayer = null;
  }

  async function mountYouTubePlayer(video) {
    state.ytError = false;
    destroyYouTubePlayer();

    const slot = document.getElementById('vd-player-slot');
    if (!slot || !video) return;

    slot.innerHTML = `<div id="vd-yt-mount" class="vd-yt-frame"></div>`;
    await ensureYouTubeAPI();

    if (!window.YT || !window.YT.Player) {
      showPlayerErrorFallback(video);
      return;
    }

    try {
      state.ytPlayer = new window.YT.Player('vd-yt-mount', {
        host: 'https://www.youtube-nocookie.com',
        videoId: video.youtube_id,
        playerVars: {
          rel: 0,
          modestbranding: 1
        },
        events: {
          onError: () => {
            showPlayerErrorFallback(video);
          }
        }
      });
    } catch (err) {
      showPlayerErrorFallback(video);
    }
  }

  function showPlayerErrorFallback(video) {
    state.ytError = true;
    destroyYouTubePlayer();
    const slot = document.getElementById('vd-player-slot');
    if (!slot) return;
    const ytUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(video.youtube_id)}`;
    slot.innerHTML = `
      <div class="sb-empty-state vd-player-fallback">
        <div class="sb-empty-icon">🎬</div>
        <h3 class="sb-empty-title">This video cannot be embedded</h3>
        <p class="sb-empty-text">The creator disabled embedding or the video is unavailable here. You can still watch it on YouTube and take notes beside it.</p>
        <a href="${ytUrl}" target="_blank" rel="noopener noreferrer" class="sb-btn">
          Open on YouTube ↗
        </a>
      </div>
    `;
  }

  function getCurrentPlaybackSeconds() {
    if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === 'function') {
      try {
        return Math.floor(state.ytPlayer.getCurrentTime() || 0);
      } catch (e) {
        return 0;
      }
    }
    return 0;
  }

  function seekPlayerTo(seconds) {
    if (state.ytPlayer && typeof state.ytPlayer.seekTo === 'function') {
      try {
        state.ytPlayer.seekTo(Number(seconds) || 0, true);
        if (typeof state.ytPlayer.playVideo === 'function') {
          state.ytPlayer.playVideo();
        }
      } catch (e) {
        // ignore
      }
    }
  }

  // ── TipTap Rich Text Editor ─────────────────────────────────
  async function loadTipTapModules() {
    if (tiptapModules) return tiptapModules;
    const [core, starterKit, underline, taskList, taskItem, highlight, link] = await Promise.all([
      import('https://esm.sh/@tiptap/core@2.11.5'),
      import('https://esm.sh/@tiptap/starter-kit@2.11.5'),
      import('https://esm.sh/@tiptap/extension-underline@2.11.5'),
      import('https://esm.sh/@tiptap/extension-task-list@2.11.5'),
      import('https://esm.sh/@tiptap/extension-task-item@2.11.5'),
      import('https://esm.sh/@tiptap/extension-highlight@2.11.5'),
      import('https://esm.sh/@tiptap/extension-link@2.11.5')
    ]);

    const TimestampNode = core.Node.create({
      name: 'timestamp',
      group: 'inline',
      inline: true,
      atom: true,
      addAttributes() {
        return {
          seconds: { default: 0 },
          label: { default: '00:00' }
        };
      },
      parseHTML() {
        return [{ tag: 'span[data-timestamp-seconds]' }];
      },
      renderHTML({ HTMLAttributes }) {
        const secs = Number(HTMLAttributes.seconds) || 0;
        const label = HTMLAttributes.label || window.NoteExporters.formatSeconds(secs);
        return [
          'span',
          {
            class: 'vd-ts-chip',
            'data-timestamp-seconds': String(secs),
            contenteditable: 'false'
          },
          `⏱ ${label}`
        ];
      }
    });

    tiptapModules = {
      Editor: core.Editor,
      StarterKit: starterKit.default,
      Underline: underline.default,
      TaskList: taskList.default,
      TaskItem: taskItem.default,
      Highlight: highlight.default,
      Link: link.default,
      TimestampNode
    };
    return tiptapModules;
  }

  function destroyEditor() {
    if (state.editor && typeof state.editor.destroy === 'function') {
      state.editor.destroy();
    }
    state.editor = null;
  }

  function setSaveStatusLabel(status) {
    state.saveStatus = status;
    const el = document.getElementById('vd-save-status');
    if (el) {
      el.textContent = status;
      el.className = `sb-pill ${status === 'Saved' ? 'sb-pill-lime' : status === 'Error' ? 'sb-pill-peach' : 'sb-pill-amber'}`;
    }
  }

  function scheduleAutosave() {
    state.isDirty = true;
    setSaveStatusLabel('Saving...');
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => {
      flushSave();
    }, 1000);
  }

  async function flushSave() {
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
      state.saveTimer = null;
    }
    if (!state.isDirty || !state.editor || !state.sb || !state.user) return;

    const title = (document.getElementById('vd-note-title-input')?.value || state.currentNoteTitle || 'Untitled note').trim() || 'Untitled note';
    state.currentNoteTitle = title;
    const contentJson = state.editor.getJSON();
    const nowIso = new Date().toISOString();

    setSaveStatusLabel('Saving...');
    try {
      if (state.currentNoteId) {
        const { error } = await state.sb
          .from('user_notes')
          .update({
            title,
            content: contentJson,
            updated_at: nowIso
          })
          .eq('id', state.currentNoteId)
          .eq('user_id', state.user.id);
        if (error) throw error;
      } else {
        const { data, error } = await state.sb
          .from('user_notes')
          .insert({
            user_id: state.user.id,
            title,
            content: contentJson,
            topic_id: state.activeTopicId || null,
            video_id: state.activeVideoId || null,
            created_at: nowIso,
            updated_at: nowIso
          })
          .select('id')
          .single();
        if (error) throw error;
        state.currentNoteId = data.id;
      }

      state.isDirty = false;
      setSaveStatusLabel('Saved');
      await fetchUserNotes();
    } catch (err) {
      console.error('Failed to autosave note:', err);
      setSaveStatusLabel('Error');
    }
  }

  async function mountNotepad(existingNote = null, defaultTitle = '') {
    destroyEditor();

    const mountEl = document.getElementById('vd-editor-mount');
    const titleInput = document.getElementById('vd-note-title-input');
    if (!mountEl) return;

    state.currentNoteId = existingNote?.id || null;
    state.currentNoteTitle = existingNote?.title || defaultTitle || 'Untitled note';
    state.isDirty = false;
    if (titleInput) titleInput.value = state.currentNoteTitle;
    setSaveStatusLabel('Saved');

    try {
      const mods = await loadTipTapModules();
      mountEl.innerHTML = '';

      state.editor = new mods.Editor({
        element: mountEl,
        extensions: [
          mods.StarterKit,
          mods.Underline,
          mods.TaskList,
          mods.TaskItem.configure({ nested: true }),
          mods.Highlight,
          mods.Link.configure({ openOnClick: false }),
          mods.TimestampNode
        ],
        content: existingNote?.content || { type: 'doc', content: [{ type: 'paragraph' }] },
        onUpdate: () => {
          scheduleAutosave();
        }
      });

      // Clickable timestamp chips seek the YouTube player
      mountEl.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-timestamp-seconds]');
        if (chip) {
          const secs = Number(chip.getAttribute('data-timestamp-seconds') || 0);
          seekPlayerTo(secs);
        }
      });
    } catch (err) {
      console.error('Could not load TipTap editor:', err);
      mountEl.innerHTML = `<div class="ai-hint">Could not load the rich text editor. Check your internet connection and refresh.</div>`;
    }
  }

  function wireNotepadControls() {
    const titleInput = document.getElementById('vd-note-title-input');
    titleInput?.addEventListener('input', () => {
      state.currentNoteTitle = titleInput.value;
      scheduleAutosave();
    });

    document.querySelectorAll('.vd-tb-btn[data-cmd]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ed = state.editor;
        if (!ed) return;
        const cmd = btn.dataset.cmd;
        const chain = ed.chain().focus();

        if (cmd === 'h1') chain.toggleHeading({ level: 1 }).run();
        else if (cmd === 'h2') chain.toggleHeading({ level: 2 }).run();
        else if (cmd === 'bold') chain.toggleBold().run();
        else if (cmd === 'italic') chain.toggleItalic().run();
        else if (cmd === 'underline') chain.toggleUnderline().run();
        else if (cmd === 'bullet') chain.toggleBulletList().run();
        else if (cmd === 'ordered') chain.toggleOrderedList().run();
        else if (cmd === 'task') chain.toggleTaskList().run();
        else if (cmd === 'code') chain.toggleCode().run();
        else if (cmd === 'codeBlock') chain.toggleCodeBlock().run();
        else if (cmd === 'highlight') chain.toggleHighlight().run();
        else if (cmd === 'hr') chain.setHorizontalRule().run();
        else if (cmd === 'link') {
          const url = window.prompt('Enter URL (https://...):');
          if (url && /^https?:\/\//i.test(url.trim())) {
            chain.setLink({ href: url.trim() }).run();
          }
        }
      });
    });

    document.getElementById('vd-insert-ts-btn')?.addEventListener('click', () => {
      if (!state.editor) return;
      const secs = getCurrentPlaybackSeconds();
      const label = window.NoteExporters.formatSeconds(secs);
      state.editor.chain().focus().insertContent({
        type: 'timestamp',
        attrs: { seconds: secs, label }
      }).insertContent(' ').run();
    });

    document.getElementById('vd-new-note-btn')?.addEventListener('click', async () => {
      await flushSave();
      const video = state.videos.find(v => v.id === state.activeVideoId);
      const topic = state.flatTopics.find(t => t.id === state.activeTopicId);
      const defaultTitle = video ? `${video.title} — Notes` : (topic ? `${topic.title} — Notes` : 'Untitled note');
      await mountNotepad(null, defaultTitle);
    });

    // Download dropdown
    const dlToggle = document.getElementById('vd-download-toggle');
    const dlMenu = document.getElementById('vd-download-menu');
    dlToggle?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dlMenu) dlMenu.style.display = dlMenu.style.display === 'block' ? 'none' : 'block';
    });

    document.addEventListener('click', () => {
      if (dlMenu) dlMenu.style.display = 'none';
    });

    document.querySelectorAll('.vd-dl-item').forEach(item => {
      item.addEventListener('click', async () => {
        if (dlMenu) dlMenu.style.display = 'none';
        if (!state.editor || !window.NoteExporters) return;

        const fmt = item.dataset.format;
        const topic = state.flatTopics.find(t => t.id === state.activeTopicId);
        const video = state.videos.find(v => v.id === state.activeVideoId);

        try {
          await window.NoteExporters.exportNote(fmt, state.editor.getJSON(), {
            title: state.currentNoteTitle || 'Untitled note',
            topicTitle: topic?.title || '',
            videoTitle: video?.title || ''
          });
        } catch (err) {
          console.error('Export failed:', err);
          alert(`Export failed: ${err.message}`);
        }
      });
    });
  }

  // ── Left Panel ──────────────────────────────────────────────
  function renderLeftPanel() {
    const container = document.getElementById('videos-topic-groups');
    if (!container) return;

    const q = state.searchQuery.trim().toLowerCase();
    container.innerHTML = '';
    let matchCount = 0;

    const skillsToShow = state.selectedSkillName
      ? state.skills.filter(s => s.name === state.selectedSkillName)
      : state.skills;

    skillsToShow.forEach(skill => {
      const filtered = q
        ? skill.topics.filter(t => t.title.toLowerCase().includes(q))
        : skill.topics;
      if (filtered.length === 0) return;
      matchCount += filtered.length;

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

        filtered.forEach(topic => {
          const isActive = !state.myNotesOpen && topic.id === state.activeTopicId;
          const vidCount = (state.videosByTopic[topic.id] || []).length;

          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className = `nt-topic-btn${isActive ? ' active' : ''}`;
          itemBtn.innerHTML = `
            <div class="nt-topic-btn-top" style="justify-content: space-between; width: 100%;">
              <span class="nt-topic-btn-title">${escapeHtml(topic.title)}</span>
              <span class="sb-pill ${vidCount > 0 ? 'sb-pill-blue' : 'sb-pill-amber'}" style="font-size: 10.5px; padding: 2px 7px;">
                ${vidCount}
              </span>
            </div>
          `;
          itemBtn.addEventListener('click', () => {
            setVideosDrawerOpen(false);
            openTopicOrVideo(topic.id, '', true);
          });
          listEl.appendChild(itemBtn);
        });

        groupEl.appendChild(listEl);
      }

      container.appendChild(groupEl);
    });

    if (matchCount === 0) {
      container.innerHTML = `<div class="sb-empty-state" style="padding: 16px;"><p class="sb-empty-text">No topics match "${escapeHtml(state.searchQuery)}".</p></div>`;
    }
  }

  // ── My Notes Manager (/my-notes or button) ──────────────────
  async function fetchUserNotes() {
    if (!state.sb || !state.user) return;
    const { data, error } = await state.sb
      .from('user_notes')
      .select('id, title, content, topic_id, video_id, created_at, updated_at')
      .eq('user_id', state.user.id)
      .order('updated_at', { ascending: false });

    if (!error) {
      state.allNotes = data || [];
    }
  }

  function renderMyNotesView() {
    const main = document.getElementById('videos-main-area');
    if (!main) return;

    destroyYouTubePlayer();
    destroyEditor();

    const topicOptions = state.flatTopics.map(t => `<option value="${escapeHtml(t.id)}" ${state.myNotesTopicFilter === t.id ? 'selected' : ''}>${escapeHtml(t.title)}</option>`).join('');

    main.innerHTML = `
      <article class="sb-card sb-header-card">
        <div class="ts-list-header">
          <div>
            <h1 class="sb-greeting" style="margin-bottom: 4px;">My Notes</h1>
            <p class="sb-greeting-sub" style="margin-bottom: 0;">All saved video and study notes, newest first.</p>
          </div>
          <div class="ts-btn-row">
            <button type="button" class="nt-nav-btn" id="mn-back-videos-btn">← Video Library</button>
            <button type="button" class="sb-btn" id="mn-new-standalone-btn">+ New note</button>
          </div>
        </div>
        <div class="mn-filters">
          <input type="search" id="mn-search-input" class="nt-search-input" placeholder="Search notes by title..." value="${escapeHtml(state.myNotesSearch)}">
          <select id="mn-topic-filter" class="stm-status-select">
            <option value="">All topics</option>
            ${topicOptions}
          </select>
        </div>
      </article>
      <div id="mn-list-container" class="ts-groups-wrap"></div>
    `;

    document.getElementById('mn-back-videos-btn')?.addEventListener('click', () => {
      state.selectedSkillName = '';
      openTopicOrVideo('', '', true);
    });
    document.getElementById('mn-new-standalone-btn')?.addEventListener('click', () => {
      openStandaloneNoteEditor(null);
    });
    document.getElementById('mn-search-input')?.addEventListener('input', (e) => {
      state.myNotesSearch = e.target.value || '';
      renderMyNotesList();
    });
    document.getElementById('mn-topic-filter')?.addEventListener('change', (e) => {
      state.myNotesTopicFilter = e.target.value || '';
      renderMyNotesList();
    });

    renderMyNotesList();
  }

  function renderMyNotesList() {
    const container = document.getElementById('mn-list-container');
    if (!container) return;

    const q = state.myNotesSearch.trim().toLowerCase();
    const filtered = state.allNotes.filter(n => {
      if (state.myNotesTopicFilter && n.topic_id !== state.myNotesTopicFilter) return false;
      if (q && !String(n.title || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">📝</div>
            <h2 class="sb-empty-title">No notes saved yet</h2>
            <p class="sb-empty-text">Open a video or click "+ New note" to start taking rich-text notes.</p>
          </div>
        </article>
      `;
      return;
    }

    container.innerHTML = filtered.map(note => {
      const topic = state.flatTopics.find(t => t.id === note.topic_id);
      const video = state.videos.find(v => v.id === note.video_id);
      const updated = new Date(note.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      const metaParts = [topic?.title, video?.title, `Updated ${updated}`].filter(Boolean).join(' · ');

      return `
        <article class="sb-card ts-topic-row">
          <div class="ts-topic-info">
            <div class="ts-topic-title-line">
              <span class="ts-topic-title">${escapeHtml(note.title || 'Untitled note')}</span>
            </div>
            <div class="ts-topic-meta">${escapeHtml(metaParts)}</div>
          </div>
          <div class="ts-btn-row">
            <button type="button" class="sb-btn mn-open-btn" data-note-id="${escapeHtml(note.id)}" style="padding: 8px 14px;">Open</button>
            <button type="button" class="nt-nav-btn mn-rename-btn" data-note-id="${escapeHtml(note.id)}">Rename</button>
            <button type="button" class="nt-nav-btn mn-delete-btn" data-note-id="${escapeHtml(note.id)}" style="color: #B84232;">Delete</button>
          </div>
        </article>
      `;
    }).join('');

    container.querySelectorAll('.mn-open-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const note = state.allNotes.find(n => n.id === btn.dataset.noteId);
        if (!note) return;
        if (note.video_id && note.topic_id) {
          openTopicOrVideo(note.topic_id, note.video_id, true, note);
        } else {
          openStandaloneNoteEditor(note);
        }
      });
    });

    container.querySelectorAll('.mn-rename-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const note = state.allNotes.find(n => n.id === btn.dataset.noteId);
        if (!note) return;
        const nextTitle = window.prompt('Rename note:', note.title || 'Untitled note');
        if (!nextTitle || !nextTitle.trim()) return;
        await state.sb
          .from('user_notes')
          .update({ title: nextTitle.trim(), updated_at: new Date().toISOString() })
          .eq('id', note.id)
          .eq('user_id', state.user.id);
        await fetchUserNotes();
        renderMyNotesList();
      });
    });

    container.querySelectorAll('.mn-delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const note = state.allNotes.find(n => n.id === btn.dataset.noteId);
        if (!note) return;
        if (!window.confirm(`Delete "${note.title || 'Untitled note'}"? This cannot be undone.`)) return;
        await state.sb
          .from('user_notes')
          .delete()
          .eq('id', note.id)
          .eq('user_id', state.user.id);
        await fetchUserNotes();
        renderMyNotesList();
      });
    });
  }

  function renderNotepadMarkup() {
    return `
      <div class="sb-card vd-notepad-card">
        <div class="vd-notepad-head">
          <input type="text" id="vd-note-title-input" class="vd-note-title-input" placeholder="Note title..." aria-label="Note title">
          <div class="vd-notepad-meta-row">
            <span id="vd-save-status" class="sb-pill sb-pill-lime">Saved</span>
            <div class="vd-notepad-actions">
              <button type="button" class="nt-nav-btn" id="vd-new-note-btn">+ New</button>
              <div class="vd-dl-wrap">
                <button type="button" class="nt-nav-btn" id="vd-download-toggle">Download ▾</button>
                <div class="vd-dl-menu" id="vd-download-menu" style="display: none;">
                  <button type="button" class="vd-dl-item" data-format="pdf">PDF (.pdf)</button>
                  <button type="button" class="vd-dl-item" data-format="docx">Word (.docx)</button>
                  <button type="button" class="vd-dl-item" data-format="md">Markdown (.md)</button>
                  <button type="button" class="vd-dl-item" data-format="txt">Plain text (.txt)</button>
                  <button type="button" class="vd-dl-item" data-format="html">HTML (.html)</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="vd-toolbar" role="toolbar" aria-label="Formatting options">
          <button type="button" class="vd-tb-btn" data-cmd="h1" title="Heading 1">H1</button>
          <button type="button" class="vd-tb-btn" data-cmd="h2" title="Heading 2">H2</button>
          <button type="button" class="vd-tb-btn" data-cmd="bold" title="Bold"><strong>B</strong></button>
          <button type="button" class="vd-tb-btn" data-cmd="italic" title="Italic"><em>I</em></button>
          <button type="button" class="vd-tb-btn" data-cmd="underline" title="Underline"><u>U</u></button>
          <button type="button" class="vd-tb-btn" data-cmd="bullet" title="Bullet list">• List</button>
          <button type="button" class="vd-tb-btn" data-cmd="ordered" title="Numbered list">1. List</button>
          <button type="button" class="vd-tb-btn" data-cmd="task" title="Checklist">☑ Task</button>
          <button type="button" class="vd-tb-btn" data-cmd="code" title="Inline code">&lt;/&gt;</button>
          <button type="button" class="vd-tb-btn" data-cmd="codeBlock" title="Code block">{ }</button>
          <button type="button" class="vd-tb-btn" data-cmd="highlight" title="Highlight">Highlight</button>
          <button type="button" class="vd-tb-btn" data-cmd="link" title="Insert link">Link</button>
          <button type="button" class="vd-tb-btn" data-cmd="hr" title="Divider">―</button>
          ${state.activeVideoId
        ? `<button type="button" class="vd-tb-btn vd-ts-insert-btn" id="vd-insert-ts-btn" title="Insert current video timestamp">⏱ Insert timestamp</button>`
        : ''
      }
        </div>

        <div id="vd-editor-mount" class="vd-editor-mount"></div>
      </div>
    `;
  }

  async function openStandaloneNoteEditor(note) {
    await flushSave();
    state.myNotesOpen = false;
    state.activeTopicId = note?.topic_id || '';
    state.activeVideoId = '';
    destroyYouTubePlayer();
    setWorkspaceVisible(true, true);

    const main = document.getElementById('videos-main-area');
    if (!main) return;

    main.innerHTML = `
      <div class="ts-btn-row" style="margin-bottom: 12px;">
        <button type="button" class="nt-nav-btn" id="vd-back-mynotes-btn">← Back to My Notes</button>
      </div>
      ${renderNotepadMarkup()}
    `;

    document.getElementById('vd-back-mynotes-btn')?.addEventListener('click', async () => {
      await flushSave();
      openMyNotes(true);
    });

    wireNotepadControls();
    await mountNotepad(note, note?.title || 'Untitled note');
  }

  // ── Topic Video List & Player+Notepad Layout ────────────────
  async function renderTopicVideosOrPlayer(topic, videoToPlay = null, noteToOpen = null) {
    const main = document.getElementById('videos-main-area');
    if (!main) return;

    const videos = state.videosByTopic[topic.id] || [];

    if (videos.length === 0) {
      setWorkspaceVisible(true, false);
      destroyYouTubePlayer();
      destroyEditor();
      main.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🎬</div>
            <h2 class="sb-empty-title">No videos added yet</h2>
            <p class="sb-empty-text">There are no videos linked to "${escapeHtml(topic.title)}" yet. Add entries to <code>/content/videos.json</code> to watch and take timestamped notes here.</p>
          </div>
        </article>
      `;
      return;
    }

    if (!videoToPlay) {
      setWorkspaceVisible(true, false);
      destroyYouTubePlayer();
      destroyEditor();
      const cardsHtml = videos.map(v => {
        const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(v.youtube_id)}/hqdefault.jpg`;
        const href = `/videos/${encodeURIComponent(topic.id)}?v=${encodeURIComponent(v.id)}`;
        return `
          <a href="${href}" class="vd-video-card vd-watch-link" data-video-id="${escapeHtml(v.id)}">
            <div class="vd-thumb-wrap">
              <img src="${thumbUrl}" alt="${escapeHtml(v.title)}" loading="lazy" class="vd-thumb-img" />
              <span class="vd-play-badge" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
              </span>
            </div>
            <div class="vd-video-card-body">
              <div class="vd-video-card-title">${escapeHtml(v.title)}</div>
              <div class="vd-video-card-meta">
                <span class="sb-pill sb-pill-peach">${escapeHtml(v.channel || 'YouTube')}</span>
                <span class="vd-watch-cta">Watch &amp; take notes →</span>
              </div>
            </div>
          </a>
        `;
      }).join('');

      main.innerHTML = `
        <article class="sb-card sb-header-card">
          <span class="sb-pill sb-pill-purple">${escapeHtml(topic.skillName)}</span>
          <h1 class="sb-greeting" style="margin: 8px 0 4px;">${escapeHtml(topic.title)}</h1>
          <p class="sb-greeting-sub" style="margin-bottom: 0;">${videos.length} ${videos.length === 1 ? 'video' : 'videos'} available. Select one to open the player &amp; notepad.</p>
        </article>
        <div class="vd-video-grid">${cardsHtml}</div>
      `;

      main.querySelectorAll('.vd-watch-link').forEach(link => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          openTopicOrVideo(topic.id, link.dataset.videoId, true);
        });
      });
      return;
    }

    // Player (60%) + Notepad (40%) — full width (left panel hidden)
    setWorkspaceVisible(true, true);
    main.innerHTML = `
      <div class="vd-player-topbar">
        <div>
          <span class="sb-pill sb-pill-purple">${escapeHtml(topic.title)}</span>
          <h1 class="vd-video-heading">${escapeHtml(videoToPlay.title)}</h1>
          <span class="vd-video-channel">${escapeHtml(videoToPlay.channel || '')}</span>
        </div>
        <div class="ts-btn-row">
          <button type="button" class="nt-nav-btn" id="vd-back-topic-videos-btn">← All topic videos</button>
          <button type="button" class="nt-nav-btn" id="vd-player-mynotes-btn">📒 My notes</button>
        </div>
      </div>

      <div class="vd-split-workspace">
        <div class="sb-card vd-player-card">
          <div id="vd-player-slot" class="vd-player-slot"></div>
        </div>
        <div class="vd-notepad-col">
          ${renderNotepadMarkup()}
        </div>
      </div>
    `;

    document.getElementById('vd-back-topic-videos-btn')?.addEventListener('click', async () => {
      await flushSave();
      openTopicOrVideo(topic.id, '', true);
    });
    document.getElementById('vd-player-mynotes-btn')?.addEventListener('click', () => {
      openMyNotes(true);
    });

    wireNotepadControls();
    await mountYouTubePlayer(videoToPlay);

    // Load most recent existing note for this video unless a specific note was requested
    const existing = noteToOpen || state.allNotes.find(n => n.video_id === videoToPlay.id) || null;
    await mountNotepad(existing, `${videoToPlay.title} — Notes`);
  }

  async function openTopicOrVideo(topicId, videoId = '', pushUrl = false, noteToOpen = null) {
    await flushSave();
    state.myNotesOpen = false;
    state.activeTopicId = topicId || '';
    state.activeVideoId = videoId || '';

    if (pushUrl && typeof state.onNavigateUrl === 'function') {
      state.onNavigateUrl({ topicId: state.activeTopicId, videoId: state.activeVideoId, myNotes: false });
    }

    const main = document.getElementById('videos-main-area');
    if (!main) return;

    if (!state.activeTopicId) {
      state.selectedSkillName = '';
      renderLeftPanel();
      showSkillPicker();
      return;
    }

    const activeTopicObj = state.flatTopics.find(t => t.id === state.activeTopicId);
    if (activeTopicObj && !state.selectedSkillName) {
      state.selectedSkillName = activeTopicObj.skillName;
      state.expandedGroups = { [activeTopicObj.skillName]: true };
    }
    renderLeftPanel();

    setWorkspaceVisible(true, Boolean(state.activeVideoId));

    const topic = state.flatTopics.find(t => t.id === state.activeTopicId);
    if (!topic) {
      destroyYouTubePlayer();
      destroyEditor();
      main.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🔍</div>
            <h2 class="sb-empty-title">Topic not found</h2>
            <p class="sb-empty-text">We couldn't find a topic with id "${escapeHtml(state.activeTopicId)}".</p>
            <button type="button" class="sb-btn" id="vd-reset-topic-btn">Back to Videos</button>
          </div>
        </article>
      `;
      document.getElementById('vd-reset-topic-btn')?.addEventListener('click', () => openTopicOrVideo('', '', true));
      return;
    }

    state.expandedGroups[topic.skillName] = true;
    renderLeftPanel();

    if (state.activeVideoId) {
      const videoObj = (state.videosByTopic[topic.id] || []).find(v => v.id === state.activeVideoId);
      if (!videoObj) {
        destroyYouTubePlayer();
        destroyEditor();
        main.innerHTML = `
          <article class="sb-card">
            <div class="sb-empty-state">
              <div class="sb-empty-icon">🔍</div>
              <h2 class="sb-empty-title">Video not found</h2>
              <p class="sb-empty-text">We couldn't find video "${escapeHtml(state.activeVideoId)}" under ${escapeHtml(topic.title)}.</p>
              <button type="button" class="sb-btn" id="vd-back-to-topic-btn">View topic videos</button>
            </div>
          </article>
        `;
        document.getElementById('vd-back-to-topic-btn')?.addEventListener('click', () => openTopicOrVideo(topic.id, '', true));
        return;
      }
      await renderTopicVideosOrPlayer(topic, videoObj, noteToOpen);
    } else {
      await renderTopicVideosOrPlayer(topic, null, null);
    }
  }

  async function openMyNotes(pushUrl = false) {
    await flushSave();
    state.myNotesOpen = true;
    state.activeTopicId = '';
    state.activeVideoId = '';
    if (pushUrl && typeof state.onNavigateUrl === 'function') {
      state.onNavigateUrl({ myNotes: true });
    }
    setWorkspaceVisible(true, true);
    renderLeftPanel();
    await fetchUserNotes();
    renderMyNotesView();
  }

  function wireStaticControls() {
    const backSkillsBtn = document.getElementById('videos-back-skills-btn');
    if (backSkillsBtn && !backSkillsBtn.dataset.wired) {
      backSkillsBtn.dataset.wired = '1';
      backSkillsBtn.addEventListener('click', async () => {
        await flushSave();
        state.selectedSkillName = '';
        state.activeTopicId = '';
        state.activeVideoId = '';
        setVideosDrawerOpen(false);
        if (typeof state.onNavigateUrl === 'function') {
          state.onNavigateUrl({ topicId: '', videoId: '', myNotes: false });
        }
        showSkillPicker();
      });
    }

    const searchEl = document.getElementById('videos-search-input');
    if (searchEl && !searchEl.dataset.wired) {
      searchEl.dataset.wired = '1';
      searchEl.addEventListener('input', () => {
        state.searchQuery = searchEl.value || '';
        renderLeftPanel();
      });
    }

    const myNotesBtn = document.getElementById('videos-my-notes-btn');
    if (myNotesBtn && !myNotesBtn.dataset.wired) {
      myNotesBtn.dataset.wired = '1';
      myNotesBtn.addEventListener('click', () => {
        setVideosDrawerOpen(false);
        openMyNotes(true);
      });
    }

    document.getElementById('videos-open-drawer-btn')?.addEventListener('click', () => setVideosDrawerOpen(true));
    document.getElementById('videos-close-drawer-btn')?.addEventListener('click', () => setVideosDrawerOpen(false));
    document.getElementById('videos-drawer-backdrop')?.addEventListener('click', () => setVideosDrawerOpen(false));
  }

  async function init({ sb, user, profile, assessments, initialTopicId, initialVideoId, initialMyNotes, onNavigateUrl }) {
    state.sb = sb;
    state.user = user;
    state.profile = profile;
    state.onNavigateUrl = onNavigateUrl;

    wireStaticControls();

    const role = profile?.target_role || profile?.goal || '';
    const { skills, flatTopics } = buildSkillAndTopicList(role, assessments);
    state.skills = skills;
    state.flatTopics = flatTopics;

    if (skills.length > 0 && Object.keys(state.expandedGroups).length === 0) {
      const sqlSkill = skills.find(s => s.name.startsWith('SQL')) || skills[0];
      state.expandedGroups[sqlSkill.name] = true;
    }

    await Promise.all([loadVideosConfig(), fetchUserNotes()]);

    if (initialMyNotes) {
      await openMyNotes(false);
    } else {
      await openTopicOrVideo(initialTopicId || '', initialVideoId || '', false);
    }
  }

  window.VideosTab = {
    init,
    openTopicOrVideo,
    openMyNotes,
    hasVideosForTopic,
    flushSave
  };
})();
