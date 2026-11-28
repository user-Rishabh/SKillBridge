/**
 * SkillBridge — Skills to Master Tab
 * Renders role-specific skills sorted by priority (core + lowest level first),
 * expandable topic checklists, and persists topic status in user_topic_progress.
 */

(function () {
  const LEVEL_RANK = {
    'Never heard of it': 0,
    'Beginner': 1,
    'Intermediate': 2,
    'Advanced': 3
  };

  const LEVEL_PILL_CLASS = {
    'Advanced': 'sb-pill-lime',
    'Intermediate': 'sb-pill-blue',
    'Beginner': 'sb-pill-peach',
    'Never heard of it': 'sb-pill-amber'
  };

  let state = {
    sb: null,
    user: null,
    profile: null,
    skills: [],          // normalized sorted skill objects with topics
    progressMap: {},     // { [topicId]: 'Not started' | 'Learning' | 'Done' }
    expandedSkills: {},  // { [skillName]: boolean }
    onProgressChange: null
  };

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
  }

  function computeSkillPriorityList(role, assessments) {
    const roleCfg = (window.ROLE_SKILLS_CONFIG || {})[role];
    const topicsCfg = window.SKILL_TOPICS_CONFIG || {};
    const assessmentMap = {};

    (assessments || []).forEach(row => {
      assessmentMap[row.skill_name] = row;
    });

    const rawSkills = [];
    if (roleCfg) {
      (roleCfg.core || []).forEach(s => {
        rawSkills.push({ name: s.name, group: 'core' });
      });
      (roleCfg.goodToHave || []).forEach(s => {
        rawSkills.push({ name: s.name, group: 'good_to_have' });
      });
    } else {
      (assessments || []).forEach(row => {
        rawSkills.push({ name: row.skill_name, group: row.skill_group || 'core' });
      });
    }

    const enriched = rawSkills.map(s => {
      const saved = assessmentMap[s.name];
      const level = saved?.level || 'Never heard of it';
      const group = saved?.skill_group || s.group || 'core';
      const rank = LEVEL_RANK[level] ?? 0;
      const topics = topicsCfg[s.name] || [];

      // Core skills below Intermediate need work; Advanced (and Intermediate/good-to-have) are on track
      const needsWork = group === 'core' ? rank < 2 : rank < 1;

      return {
        name: s.name,
        group,
        groupLabel: group === 'core' ? 'Core' : 'Good to have',
        level,
        rank,
        needsWork,
        topics
      };
    });

    // Sort: core skills first, then lowest level first
    enriched.sort((a, b) => {
      if (a.group !== b.group) {
        return a.group === 'core' ? -1 : 1;
      }
      if (a.rank !== b.rank) {
        return a.rank - b.rank;
      }
      return a.name.localeCompare(b.name);
    });

    return enriched;
  }

  function getProgressStats() {
    let totalTopics = 0;
    let doneTopics = 0;
    let learningTopics = 0;

    state.skills.forEach(skill => {
      (skill.topics || []).forEach(topic => {
        totalTopics++;
        const st = state.progressMap[topic.id] || 'Not started';
        if (st === 'Done') doneTopics++;
        else if (st === 'Learning') learningTopics++;
      });
    });

    return {
      totalSkills: state.skills.length,
      needsWorkCount: state.skills.filter(s => s.needsWork).length,
      totalTopics,
      doneTopics,
      learningTopics,
      hasAnyProgress: doneTopics > 0 || learningTopics > 0
    };
  }

  function renderLoading() {
    const summaryEl = document.getElementById('skills-summary-bar');
    const listEl = document.getElementById('skills-master-list');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="sb-skeleton sb-skel-box" style="height: 76px;"></div>
        <div class="sb-skeleton sb-skel-box" style="height: 76px;"></div>
        <div class="sb-skeleton sb-skel-box" style="height: 76px;"></div>
      `;
    }
    if (listEl) {
      listEl.innerHTML = `
        <div class="sb-card"><div class="sb-skeleton sb-skel-box"></div></div>
        <div class="sb-card"><div class="sb-skeleton sb-skel-box"></div></div>
        <div class="sb-card"><div class="sb-skeleton sb-skel-box"></div></div>
      `;
    }
  }

  function renderError(message) {
    const summaryEl = document.getElementById('skills-summary-bar');
    const listEl = document.getElementById('skills-master-list');
    if (summaryEl) summaryEl.innerHTML = '';
    if (listEl) {
      listEl.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">⚠️</div>
            <h3 class="sb-empty-title">Could not load Skills to Master</h3>
            <p class="sb-empty-text">${escapeHtml(message || 'Please check your connection and try again.')}</p>
            <button type="button" class="sb-btn" id="skills-retry-btn">Try again</button>
          </div>
        </article>
      `;
      document.getElementById('skills-retry-btn')?.addEventListener('click', () => {
        window.SkillsToMaster.load(state);
      });
    }
  }

  function renderSummary() {
    const summaryEl = document.getElementById('skills-summary-bar');
    if (!summaryEl) return;

    const stats = getProgressStats();
    summaryEl.innerHTML = `
      <div class="stm-stat-card">
        <span class="stm-stat-label">Total skills</span>
        <strong class="stm-stat-value">${stats.totalSkills}</strong>
      </div>
      <div class="stm-stat-card">
        <span class="stm-stat-label">Needs work</span>
        <strong class="stm-stat-value">${stats.needsWorkCount}</strong>
      </div>
      <div class="stm-stat-card">
        <span class="stm-stat-label">Topics done</span>
        <strong class="stm-stat-value">${stats.doneTopics} <span class="stm-stat-sub">of ${stats.totalTopics}</span></strong>
      </div>
    `;
  }

  function renderSkillList() {
    const listEl = document.getElementById('skills-master-list');
    if (!listEl) return;

    if (state.skills.length === 0) {
      listEl.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🎯</div>
            <h3 class="sb-empty-title">No skills found for your role</h3>
            <p class="sb-empty-text">Complete your placement goals and skill self-assessment to see your skills here.</p>
            <a href="/onboarding?edit=true" class="sb-btn">Edit goals</a>
          </div>
        </article>
      `;
      return;
    }

    const allZeroTopics = state.skills.every(s => !s.topics || s.topics.length === 0);
    if (allZeroTopics) {
      const role = state.profile?.target_role || state.profile?.goal || 'your role';
      listEl.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">📚</div>
            <h3 class="sb-empty-title">Topics for ${escapeHtml(role)} are coming soon</h3>
            <p class="sb-empty-text">Detailed topic checklists are currently ready for Software Developer and Data Analyst.</p>
          </div>
        </article>
      `;
      return;
    }

    listEl.innerHTML = '';

    state.skills.forEach(skill => {
      const isExpanded = Boolean(state.expandedSkills[skill.name]);
      const topics = skill.topics || [];
      const doneCount = topics.filter(t => (state.progressMap[t.id] || 'Not started') === 'Done').length;

      const card = document.createElement('article');
      card.className = 'sb-card stm-skill-card';

      const headerBtn = document.createElement('button');
      headerBtn.type = 'button';
      headerBtn.className = 'stm-skill-header';
      headerBtn.setAttribute('aria-expanded', String(isExpanded));

      const levelClass = LEVEL_PILL_CLASS[skill.level] || 'sb-pill-amber';
      const groupClass = skill.group === 'core' ? 'sb-pill-purple' : 'sb-pill-blue';
      const statusClass = skill.needsWork ? 'sb-pill-peach' : 'sb-pill-lime';
      const statusLabel = skill.needsWork ? 'Needs work' : 'On track';

      headerBtn.innerHTML = `
        <div class="stm-skill-main">
          <div class="stm-skill-title-row">
            <h3 class="stm-skill-name">${escapeHtml(skill.name)}</h3>
            <div class="stm-skill-pills">
              <span class="sb-pill ${groupClass}">${escapeHtml(skill.groupLabel)}</span>
              <span class="sb-pill ${levelClass}">${escapeHtml(skill.level)}</span>
              <span class="sb-pill ${statusClass}">${escapeHtml(statusLabel)}</span>
            </div>
          </div>
          <div class="stm-skill-progress-row">
            <span class="stm-progress-text">${doneCount} of ${topics.length} topics done</span>
          </div>
        </div>
        <span class="stm-chevron" aria-hidden="true">${isExpanded ? '▲' : '▼'}</span>
      `;

      headerBtn.addEventListener('click', () => {
        state.expandedSkills[skill.name] = !state.expandedSkills[skill.name];
        renderSkillList();
      });

      card.appendChild(headerBtn);

      if (isExpanded) {
        const body = document.createElement('div');
        body.className = 'stm-topics-body';

        if (topics.length === 0) {
          body.innerHTML = `
            <div class="sb-empty-state" style="padding: 16px;">
              <p class="sb-empty-text">Topics for this skill will be added soon.</p>
            </div>
          `;
        } else {
          topics.forEach(topic => {
            const currentStatus = state.progressMap[topic.id] || 'Not started';
            const row = document.createElement('div');
            row.className = 'stm-topic-row';

            const info = document.createElement('div');
            info.className = 'stm-topic-info';

            const titleRow = document.createElement('div');
            titleRow.className = 'stm-topic-title-row';

            const titleEl = document.createElement('span');
            titleEl.className = 'stm-topic-title';
            titleEl.textContent = topic.title;

            const impPill = document.createElement('span');
            impPill.className = `sb-pill ${topic.importance === 'must know' ? 'sb-pill-peach' : 'sb-pill-amber'}`;
            impPill.textContent = topic.importance;

            titleRow.appendChild(titleEl);
            titleRow.appendChild(impPill);

            const descEl = document.createElement('p');
            descEl.className = 'stm-topic-desc';
            descEl.textContent = topic.description;

            info.appendChild(titleRow);
            info.appendChild(descEl);

            const controls = document.createElement('div');
            controls.className = 'stm-topic-controls';

            const select = document.createElement('select');
            select.className = 'stm-status-select';
            select.setAttribute('aria-label', `Status for ${topic.title}`);
            ['Not started', 'Learning', 'Done'].forEach(optVal => {
              const opt = document.createElement('option');
              opt.value = optVal;
              opt.textContent = optVal;
              if (currentStatus === optVal) opt.selected = true;
              select.appendChild(opt);
            });

            select.addEventListener('change', async () => {
              const nextStatus = select.value;
              await updateTopicStatus(topic.id, nextStatus, select);
            });

            const notesLink = document.createElement('a');
            notesLink.href = `/notes/${encodeURIComponent(topic.id)}`;
            notesLink.className = 'stm-action-btn stm-action-btn-active';
            notesLink.textContent = 'Notes';
            notesLink.addEventListener('click', (e) => {
              if (typeof window.openNotesTopic === 'function') {
                e.preventDefault();
                window.openNotesTopic(topic.id);
              }
            });

            const testLink = document.createElement('a');
            testLink.href = `/tests/${encodeURIComponent(topic.id)}`;
            testLink.className = 'stm-action-btn stm-action-btn-active';
            testLink.textContent = 'Test';
            testLink.addEventListener('click', (e) => {
              if (typeof window.openTestTopic === 'function') {
                e.preventDefault();
                window.openTestTopic(topic.id);
              }
            });

            controls.appendChild(select);
            controls.appendChild(notesLink);
            controls.appendChild(testLink);

            row.appendChild(info);
            row.appendChild(controls);
            body.appendChild(row);
          });
        }

        card.appendChild(body);
      }

      listEl.appendChild(card);
    });
  }

  async function updateTopicStatus(topicId, newStatus, selectEl) {
    if (!state.sb || !state.user) return;
    const previous = state.progressMap[topicId] || 'Not started';

    state.progressMap[topicId] = newStatus;
    if (selectEl) selectEl.disabled = true;
    renderSummary();
    if (typeof state.onProgressChange === 'function') {
      state.onProgressChange(getProgressStats(), topicId, newStatus);
    }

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

      // Refresh card counts cleanly
      renderSkillList();
    } catch (err) {
      console.error('Failed to update topic progress:', err);
      state.progressMap[topicId] = previous;
      renderSummary();
      renderSkillList();
      if (typeof state.onProgressChange === 'function') {
        state.onProgressChange(getProgressStats());
      }
      alert(`Could not save topic status: ${err.message}`);
    }
  }

  async function load({ sb, user, profile, assessments, onProgressChange }) {
    state.sb = sb || state.sb;
    state.user = user || state.user;
    state.profile = profile || state.profile;
    state.onProgressChange = onProgressChange || state.onProgressChange;

    renderLoading();

    try {
      const role = state.profile?.target_role || state.profile?.goal || '';
      state.skills = computeSkillPriorityList(role, assessments || []);

      // Expand the first priority skill by default if nothing is expanded yet
      if (state.skills.length > 0 && Object.keys(state.expandedSkills).length === 0) {
        state.expandedSkills[state.skills[0].name] = true;
      }

      const { data: progressRows, error } = await state.sb
        .from('user_topic_progress')
        .select('topic_id, status')
        .eq('user_id', state.user.id);

      if (error) throw error;

      state.progressMap = {};
      (progressRows || []).forEach(row => {
        state.progressMap[row.topic_id] = row.status;
      });

      renderSummary();
      renderSkillList();

      const stats = getProgressStats();
      if (typeof state.onProgressChange === 'function') {
        state.onProgressChange(stats);
      }
      return stats;
    } catch (err) {
      console.error('Skills to Master load failed:', err);
      renderError(err.message);
      return null;
    }
  }

  function setStatusLocally(topicId, status) {
    state.progressMap[topicId] = status;
    renderSummary();
    renderSkillList();
    if (typeof state.onProgressChange === 'function') {
      state.onProgressChange(getProgressStats(), topicId, newStatus);
    }
  }

  window.SkillsToMaster = {
    load,
    getProgressStats,
    setStatusLocally
  };
})();
