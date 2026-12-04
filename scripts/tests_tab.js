/**
 * SkillBridge — Tests Tab & Runner (/tests and /tests/<topic-id>)
 * Plain factual recording only: no pass/fail, no grades, no weak/strong labels.
 */

(function () {
  const QUESTIONS_PER_RUN = 5;

  const AVAILABLE_TEST_IDS = new Set([
    'sql-select-filtering',
    'sql-sorting-pagination',
    'sql-aggregations-group-by',
    'sql-joins',
    'sql-subqueries',
    'sql-window-functions',
    'sql-ctes',
    'sql-constraints-keys',
    'sql-normalization',
    'sql-indexes',
    'sql-transactions',
    'sql-query-optimization',
    'dsa-complexity-big-o',
    'dsa-arrays-two-pointers',
    'dsa-hashing-maps',
    'dsa-stacks-queues',
    'dsa-linked-lists',
    'dsa-binary-search',
    'dsa-trees-graphs',
    'dsa-dp-basics',
    'oop-classes-encapsulation',
    'oop-inheritance-polymorphism',
    'oop-abstraction-interfaces',
    'oop-solid-principles',
    'oop-common-patterns',
    'os-processes-threads',
    'os-cpu-scheduling',
    'os-deadlocks-synchronization',
    'os-virtual-memory-paging',
    'dbms-concurrency-locking',
    'git-basics-workflow',
    'git-branching-merging',
    'git-remotes-prs',
    'git-undo-rebase',
    'sd-client-server-scaling',
    'sd-caching-cdn',
    'sd-sql-vs-nosql',
    'sd-rate-limiting-queues',
    'net-osi-tcp-ip',
    'net-tcp-vs-udp',
    'net-dns-http-https',
    'net-http-status-methods',
    'test-unit-assertions',
    'test-mocking-isolation',
    'test-debugging-breakpoints',
    'test-integration-basics',
    'api-rest-resources',
    'api-validation-errors',
    'api-auth-jwt-sessions',
    'api-pagination-filtering',
    'excel-lookups',
    'excel-pivot-tables',
    'excel-conditional-formulas',
    'excel-cleaning-shortcuts',
    'excel-charts-formatting',
    'viz-chart-selection',
    'viz-star-schema-modeling',
    'viz-calculated-fields-dax',
    'viz-interactive-dashboards',
    'py-pandas-dataframes',
    'py-pandas-cleaning',
    'py-pandas-groupby-merge',
    'py-numpy-vectorization',
    'py-eda-plotting',
    'stats-descriptive',
    'stats-distributions-clt',
    'stats-hypothesis-testing',
    'stats-ab-testing-design',
    'kpi-funnel-conversion',
    'kpi-retention-churn',
    'kpi-revenue-cac-ltv',
    'kpi-root-cause-analysis',
    'etl-dirty-data-patterns',
    'etl-outliers-missing',
    'etl-pipeline-basics',
    'etl-data-quality-checks',
    'story-so-what-insights',
    'story-executive-summary',
    'story-avoiding-clutter',
    'story-case-walkthrough'
  ]);

  let state = {
    sb: null,
    user: null,
    profile: null,
    skills: [],
    flatTopics: [],
    attemptsByTopic: {}, // { [topicId]: [attemptRows...] }
    selectedSkillName: '',
    searchQuery: '',
    activeTopicId: '',
    runner: null,        // active in-memory 5-question session (never saved until all 5 complete)
    onNavigateUrl: null
  };

  function hasTestFile(topicId) {
    return AVAILABLE_TEST_IDS.has(String(topicId || '').trim());
  }

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatRelativeTime(isoDate) {
    if (!isoDate) return '';
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return days === 1 ? '1 day ago' : `${days} days ago`;
  }

  function formatDateShort(isoDate) {
    if (!isoDate) return '';
    return new Date(isoDate).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function renderRichText(text) {
    if (window.NotesLoader && typeof window.NotesLoader.renderMarkdownToHtml === 'function') {
      return window.NotesLoader.renderMarkdownToHtml(text);
    }
    return `<p>${escapeHtml(text)}</p>`;
  }

  function wireCopyButtons(container) {
    container.querySelectorAll('.md-copy-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const raw = btn.getAttribute('data-copy-code') || '';
        try {
          await navigator.clipboard.writeText(raw);
          btn.textContent = 'Copied ✓';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        } catch (e) {
          btn.textContent = 'Copy';
        }
      });
    });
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

  async function fetchAttempts() {
    if (!state.sb || !state.user) return;
    const { data, error } = await state.sb
      .from('test_attempts')
      .select('id, topic_id, total_questions, correct_count, started_at, completed_at')
      .eq('user_id', state.user.id)
      .order('completed_at', { ascending: false });

    if (error) throw error;

    const grouped = {};
    (data || []).forEach(row => {
      if (!grouped[row.topic_id]) grouped[row.topic_id] = [];
      grouped[row.topic_id].push(row);
    });
    state.attemptsByTopic = grouped;
  }

  // ── Step 1: Skill Picker & Step 2: Topic List (/tests) ──────
  function renderTopicList() {
    const root = document.getElementById('tests-root');
    if (!root) return;

    if (state.skills.length === 0) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🧪</div>
            <h2 class="sb-empty-title">No test topics available yet</h2>
            <p class="sb-empty-text">Topic tests are currently available for Software Developer and Data Analyst.</p>
          </div>
        </article>
      `;
      return;
    }

    // If no skill chosen yet, show Step 1: Choose a skill
    if (!state.selectedSkillName) {
      const skillCardsHtml = state.skills.map(skill => {
        const totalTopics = skill.topics.length;
        const readyTests = skill.topics.filter(t => hasTestFile(t.id)).length;
        const totalAttempts = skill.topics.reduce((sum, t) => sum + (state.attemptsByTopic[t.id]?.length || 0), 0);

        return `
          <button type="button" class="sb-card ts-skill-pick-card" data-skill-name="${escapeHtml(skill.name)}">
            <div class="ts-skill-pick-top">
              <span class="sb-pill ${readyTests > 0 ? 'sb-pill-blue' : 'sb-pill-amber'}">
                ${readyTests > 0 ? `${readyTests} ${readyTests === 1 ? 'test' : 'tests'} ready` : 'Tests coming soon'}
              </span>
              <span class="ts-pick-arrow" aria-hidden="true">→</span>
            </div>
            <h2 class="ts-skill-pick-title">${escapeHtml(skill.name)}</h2>
            <div class="ts-topic-meta">
              <span>${totalTopics} topics</span>
              <span>·</span>
              <span>${totalAttempts} ${totalAttempts === 1 ? 'attempt' : 'attempts'}</span>
            </div>
          </button>
        `;
      }).join('');

      root.innerHTML = `
        <article class="sb-card sb-header-card">
          <div class="ts-list-header">
            <div>
              <h1 class="sb-greeting" style="margin-bottom: 4px;">Topic Tests</h1>
              <p class="sb-greeting-sub" style="margin-bottom: 0;">
                Choose a skill first, then pick a topic to start a 5-question test.
              </p>
            </div>
          </div>
        </article>
        <div class="ts-skill-grid">${skillCardsHtml}</div>
      `;

      root.querySelectorAll('.ts-skill-pick-card').forEach(btn => {
        btn.addEventListener('click', () => {
          state.selectedSkillName = btn.dataset.skillName || '';
          state.searchQuery = '';
          renderTopicList();
        });
      });
      return;
    }

    // Step 2: Topics inside the selected skill
    root.innerHTML = `
      <article class="sb-card sb-header-card">
        <div class="ts-list-header">
          <div>
            <button type="button" class="nt-nav-btn ts-back-skills-btn" id="ts-all-skills-btn" style="margin-bottom: 10px;">
              ← All skills
            </button>
            <h1 class="sb-greeting" style="margin-bottom: 4px;">${escapeHtml(state.selectedSkillName)}</h1>
            <p class="sb-greeting-sub" style="margin-bottom: 0;">
              5 randomized questions per session. Select any topic below to start.
            </p>
          </div>
          <input
            type="search"
            id="tests-search-input"
            class="nt-search-input ts-search-input"
            placeholder="Search topics..."
            value="${escapeHtml(state.searchQuery)}"
            aria-label="Search test topics"
          >
        </div>
      </article>
      <div id="tests-groups-container" class="ts-groups-wrap"></div>
    `;

    document.getElementById('ts-all-skills-btn')?.addEventListener('click', () => {
      state.selectedSkillName = '';
      state.searchQuery = '';
      renderTopicList();
    });

    const searchEl = document.getElementById('tests-search-input');
    searchEl?.addEventListener('input', () => {
      state.searchQuery = searchEl.value || '';
      renderTopicGroups();
    });

    renderTopicGroups();
  }

  function renderTopicGroups() {
    const container = document.getElementById('tests-groups-container');
    if (!container) return;

    const q = state.searchQuery.trim().toLowerCase();
    container.innerHTML = '';
    let matchCount = 0;

    const skillsToRender = state.selectedSkillName
      ? state.skills.filter(s => s.name === state.selectedSkillName)
      : state.skills;

    skillsToRender.forEach(skill => {
      const filtered = q
        ? skill.topics.filter(t => t.title.toLowerCase().includes(q))
        : skill.topics;
      if (filtered.length === 0) return;
      matchCount += filtered.length;

      const card = document.createElement('article');
      card.className = 'sb-card ts-group-card';

      const heading = document.createElement('h2');
      heading.className = 'ts-group-title';
      heading.textContent = skill.name;
      card.appendChild(heading);

      const list = document.createElement('div');
      list.className = 'ts-topic-list';

      filtered.forEach(topic => {
        const available = hasTestFile(topic.id);
        const attempts = state.attemptsByTopic[topic.id] || [];
        const attemptCount = attempts.length;
        const last = attempts[0];

        const lastText = last
          ? `Last: ${last.correct_count}/${last.total_questions}, ${formatRelativeTime(last.completed_at)}`
          : 'Not attempted yet';

        const row = document.createElement('div');
        row.className = 'ts-topic-row';

        row.innerHTML = `
          <div class="ts-topic-info">
            <div class="ts-topic-title-line">
              <span class="ts-topic-title">${escapeHtml(topic.title)}</span>
              <span class="sb-pill ${available ? 'sb-pill-blue' : 'sb-pill-amber'}">
                ${available ? `${QUESTIONS_PER_RUN} questions` : 'Test coming soon'}
              </span>
            </div>
            <div class="ts-topic-meta">
              <span>${attemptCount} ${attemptCount === 1 ? 'attempt' : 'attempts'}</span>
              <span>·</span>
              <span>${escapeHtml(lastText)}</span>
            </div>
          </div>
          <div class="ts-topic-actions">
            ${
              available
                ? `<a href="/tests/${encodeURIComponent(topic.id)}" class="sb-btn ts-start-link" data-topic-id="${escapeHtml(topic.id)}">Start test →</a>`
                : `<button type="button" class="stm-action-btn" disabled title="Test coming soon">Coming soon</button>`
            }
          </div>
        `;

        row.querySelector('.ts-start-link')?.addEventListener('click', (e) => {
          e.preventDefault();
          openTopic(topic.id, true);
        });

        list.appendChild(row);
      });

      card.appendChild(list);
      container.appendChild(card);
    });

    if (matchCount === 0) {
      container.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <p class="sb-empty-text">No topics match "${escapeHtml(state.searchQuery)}".</p>
          </div>
        </article>
      `;
    }
  }

  // ── Question Selection (avoid repeating exact last set) ─────
  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function pickFiveQuestions(topicId, allQuestions) {
    let lastIds = new Set();
    const attempts = state.attemptsByTopic[topicId] || [];
    if (attempts.length > 0 && state.sb && state.user) {
      const { data: prevAnswers } = await state.sb
        .from('test_answers')
        .select('question_id')
        .eq('user_id', state.user.id)
        .eq('attempt_id', attempts[0].id);
      (prevAnswers || []).forEach(a => lastIds.add(a.question_id));
    }

    const unseen = shuffle(allQuestions.filter(q => !lastIds.has(q.id)));
    const seen = shuffle(allQuestions.filter(q => lastIds.has(q.id)));
    const selected = [...unseen, ...seen].slice(0, Math.min(QUESTIONS_PER_RUN, allQuestions.length));
    return shuffle(selected);
  }

  // ── Test Runner (/tests/<topic-id>) ─────────────────────────
  async function loadTestBank(topicId) {
    if (!hasTestFile(topicId)) return { status: 'missing' };
    try {
      const res = await fetch(`/content/tests/${encodeURIComponent(topicId)}.json`, { cache: 'no-cache' });
      if (res.status === 404) return { status: 'missing' };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data?.questions) || data.questions.length === 0) {
        return { status: 'missing' };
      }
      return { status: 'ok', bank: data };
    } catch (err) {
      return { status: 'error', error: err.message };
    }
  }

  function renderAttemptHistoryBlock(topicId) {
    const attempts = state.attemptsByTopic[topicId] || [];
    if (attempts.length === 0) {
      return `
        <div class="ts-history-box">
          <h3 class="ts-history-title">Attempt history</h3>
          <p class="sb-none-text">No completed attempts for this topic yet.</p>
        </div>
      `;
    }
    const items = attempts.map(a => `
      <div class="ts-history-row">
        <span>${escapeHtml(formatDateShort(a.completed_at))}</span>
        <span class="sb-pill sb-pill-blue">${a.correct_count} of ${a.total_questions}</span>
      </div>
    `).join('');

    return `
      <div class="ts-history-box">
        <h3 class="ts-history-title">Attempt history (${attempts.length})</h3>
        <div class="ts-history-list">${items}</div>
      </div>
    `;
  }

  async function startTopicSession(topic) {
    const root = document.getElementById('tests-root');
    if (!root) return;

    root.innerHTML = `
      <article class="sb-card">
        <div class="sb-skeleton sb-skel-title"></div>
        <div class="sb-skeleton sb-skel-box" style="height: 220px;"></div>
      </article>
    `;

    const bankResult = await loadTestBank(topic.id);
    if (state.activeTopicId !== topic.id) return;

    if (bankResult.status === 'error') {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">⚠️</div>
            <h2 class="sb-empty-title">Could not load test</h2>
            <p class="sb-empty-text">${escapeHtml(bankResult.error)}</p>
            <button type="button" class="sb-btn" id="ts-back-list-btn">Back to tests</button>
          </div>
        </article>
      `;
      document.getElementById('ts-back-list-btn')?.addEventListener('click', () => openTopic('', true));
      return;
    }

    if (bankResult.status === 'missing') {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-empty-state">
            <div class="sb-empty-icon">🧪</div>
            <h2 class="sb-empty-title">Test coming soon</h2>
            <p class="sb-empty-text">We are preparing placement questions for "${escapeHtml(topic.title)}". All SQL topics already have 10-question banks.</p>
            <div class="ts-btn-row">
              <button type="button" class="sb-btn" id="ts-back-list-btn">← Back to tests</button>
              <a href="/notes/${encodeURIComponent(topic.id)}" class="nt-nav-btn ts-notes-link" data-topic-id="${escapeHtml(topic.id)}">Read notes</a>
            </div>
          </div>
        </article>
      `;
      document.getElementById('ts-back-list-btn')?.addEventListener('click', () => openTopic('', true));
      root.querySelector('.ts-notes-link')?.addEventListener('click', (e) => {
        if (typeof window.openNotesTopic === 'function') {
          e.preventDefault();
          window.openNotesTopic(topic.id);
        }
      });
      return;
    }

    const questions = await pickFiveQuestions(topic.id, bankResult.bank.questions);
    state.runner = {
      topic,
      questions,
      index: 0,
      selectedOption: null,
      submittedCurrent: false,
      startedAt: new Date().toISOString(),
      answers: [] // { question, selectedOption, isCorrect }
    };

    renderRunnerQuestion();
  }

  function renderRunnerQuestion() {
    const root = document.getElementById('tests-root');
    const r = state.runner;
    if (!root || !r) return;

    const q = r.questions[r.index];
    const total = r.questions.length;
    const isLast = r.index === total - 1;
    const optionLetters = ['A', 'B', 'C', 'D'];

    const questionHtml = renderRichText(q.question);

    const optionsHtml = q.options.map((opt, idx) => {
      let cls = 'ts-option-btn';
      if (r.submittedCurrent) {
        if (idx === q.correct) cls += ' option-correct';
        else if (idx === r.selectedOption) cls += ' option-wrong';
      } else if (idx === r.selectedOption) {
        cls += ' selected';
      }

      return `
        <button
          type="button"
          class="${cls}"
          data-opt-index="${idx}"
          ${r.submittedCurrent ? 'disabled' : ''}
        >
          <span class="ts-opt-letter">${optionLetters[idx]}</span>
          <span class="ts-opt-text">${escapeHtml(opt)}</span>
        </button>
      `;
    }).join('');

    const currentAnswerRecord = r.submittedCurrent ? r.answers[r.answers.length - 1] : null;
    const feedbackHtml = r.submittedCurrent
      ? `
        <div class="ts-feedback-box ${currentAnswerRecord.isCorrect ? 'is-correct' : 'is-incorrect'}">
          <div class="ts-feedback-label">
            ${currentAnswerRecord.isCorrect ? 'Correct' : 'Incorrect'}
          </div>
          <p class="ts-feedback-exp">${escapeHtml(q.explanation)}</p>
        </div>
      `
      : '';

    root.innerHTML = `
      <article class="sb-card ts-runner-card">
        <div class="ts-runner-top">
          <div>
            <span class="sb-pill sb-pill-purple">${escapeHtml(r.topic.skillName)}</span>
            <h1 class="ts-runner-title">${escapeHtml(r.topic.title)}</h1>
          </div>
          <button type="button" class="nt-nav-btn" id="ts-exit-btn">← Back to tests</button>
        </div>

        <div class="ts-progress-row">
          <span class="ts-progress-label">Question ${r.index + 1} of ${total}</span>
          <div class="ts-runner-pills">
            <span class="sb-pill sb-pill-blue">${escapeHtml(q.concept)}</span>
            <span class="sb-pill sb-pill-amber">${escapeHtml(q.difficulty)}</span>
          </div>
        </div>

        <div class="ts-question-body nt-markdown-body">
          ${questionHtml}
        </div>

        <div class="ts-options-list">
          ${optionsHtml}
        </div>

        ${feedbackHtml}

        <div class="ts-runner-footer">
          ${
            !r.submittedCurrent
              ? `<button type="button" class="sb-btn" id="ts-submit-answer-btn" ${r.selectedOption === null ? 'disabled' : ''}>Submit answer</button>`
              : `<button type="button" class="sb-btn" id="ts-next-question-btn">${isLast ? 'See results →' : 'Next question →'}</button>`
          }
        </div>

        ${renderAttemptHistoryBlock(r.topic.id)}
      </article>
    `;

    wireCopyButtons(root);

    document.getElementById('ts-exit-btn')?.addEventListener('click', () => {
      state.runner = null; // leaving mid-test does not save a partial attempt
      openTopic('', true);
    });

    if (!r.submittedCurrent) {
      root.querySelectorAll('.ts-option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          r.selectedOption = Number(btn.dataset.optIndex);
          renderRunnerQuestion();
        });
      });

      document.getElementById('ts-submit-answer-btn')?.addEventListener('click', () => {
        if (r.selectedOption === null) return;
        const isCorrect = r.selectedOption === q.correct;
        r.submittedCurrent = true;
        r.answers.push({
          question: q,
          selectedOption: r.selectedOption,
          isCorrect
        });
        renderRunnerQuestion();
      });
    } else {
      document.getElementById('ts-next-question-btn')?.addEventListener('click', async () => {
        if (isLast) {
          await finishAndSaveAttempt();
        } else {
          r.index += 1;
          r.selectedOption = null;
          r.submittedCurrent = false;
          renderRunnerQuestion();
        }
      });
    }
  }

  async function finishAndSaveAttempt() {
    const r = state.runner;
    const root = document.getElementById('tests-root');
    if (!r || !root) return;

    const totalQuestions = r.questions.length;
    const correctCount = r.answers.filter(a => a.isCorrect).length;
    const completedAt = new Date().toISOString();

    const nextBtn = document.getElementById('ts-next-question-btn');
    if (nextBtn) {
      nextBtn.disabled = true;
      nextBtn.textContent = 'Saving...';
    }

    let saveErrorMsg = '';
    try {
      const { data: attemptRow, error: attemptErr } = await state.sb
        .from('test_attempts')
        .insert({
          user_id: state.user.id,
          topic_id: r.topic.id,
          total_questions: totalQuestions,
          correct_count: correctCount,
          started_at: r.startedAt,
          completed_at: completedAt
        })
        .select('id, topic_id, total_questions, correct_count, started_at, completed_at')
        .single();

      if (attemptErr) throw attemptErr;

      const answerRows = r.answers.map(a => ({
        attempt_id: attemptRow.id,
        user_id: state.user.id,
        question_id: a.question.id,
        concept: a.question.concept,
        selected_option: a.selectedOption,
        is_correct: a.isCorrect
      }));

      const { error: ansErr } = await state.sb
        .from('test_answers')
        .insert(answerRows);

      if (ansErr) throw ansErr;

      if (!state.attemptsByTopic[r.topic.id]) state.attemptsByTopic[r.topic.id] = [];
      state.attemptsByTopic[r.topic.id].unshift(attemptRow);
    } catch (err) {
      console.error('Failed to save test attempt:', err);
      saveErrorMsg = err.message || 'Could not save attempt to database.';
    }

    renderResultScreen(r, correctCount, totalQuestions, saveErrorMsg);
    state.runner = null;
  }

  function renderResultScreen(r, correctCount, totalQuestions, saveErrorMsg) {
    const root = document.getElementById('tests-root');
    if (!root) return;

    // Concept breakdown as plain text (e.g., "inner vs left join: 1 of 2")
    const conceptMap = {};
    r.answers.forEach(a => {
      const c = a.question.concept || 'general';
      if (!conceptMap[c]) conceptMap[c] = { correct: 0, total: 0 };
      conceptMap[c].total += 1;
      if (a.isCorrect) conceptMap[c].correct += 1;
    });

    const conceptHtml = Object.entries(conceptMap).map(([concept, counts]) => `
      <div class="ts-concept-row">
        <span>${escapeHtml(concept)}</span>
        <span class="sb-pill sb-pill-blue">${counts.correct} of ${counts.total}</span>
      </div>
    `).join('');

    const reviewHtml = r.answers.map((a, idx) => {
      const q = a.question;
      const userAns = q.options[a.selectedOption] ?? '—';
      const rightAns = q.options[q.correct] ?? '—';
      return `
        <div class="ts-review-item">
          <div class="ts-review-top">
            <span class="ts-review-num">Question ${idx + 1}</span>
            <span class="sb-pill ${a.isCorrect ? 'sb-pill-lime' : 'sb-pill-peach'}">
              ${a.isCorrect ? 'Correct' : 'Incorrect'}
            </span>
          </div>
          <div class="ts-review-q nt-markdown-body">${renderRichText(q.question)}</div>
          <div class="ts-review-answers">
            <div><strong>Your answer:</strong> ${escapeHtml(userAns)}</div>
            <div><strong>Correct answer:</strong> ${escapeHtml(rightAns)}</div>
          </div>
          <p class="ts-review-exp">${escapeHtml(q.explanation)}</p>
        </div>
      `;
    }).join('');

    root.innerHTML = `
      <article class="sb-card ts-runner-card">
        <div class="ts-result-header">
          <span class="sb-pill sb-pill-purple">${escapeHtml(r.topic.title)}</span>
          <h1 class="ts-result-score">${correctCount} of ${totalQuestions} correct</h1>
          ${saveErrorMsg ? `<div class="ai-hint">Could not save attempt: ${escapeHtml(saveErrorMsg)}</div>` : ''}
          <div class="ts-btn-row" style="margin-top: 8px;">
            <button type="button" class="sb-btn" id="ts-try-again-btn">Try again</button>
            <button type="button" class="nt-nav-btn" id="ts-result-back-btn">Back to tests</button>
            <a href="/notes/${encodeURIComponent(r.topic.id)}" class="nt-nav-btn ts-notes-link" data-topic-id="${escapeHtml(r.topic.id)}">
              Read notes for this topic
            </a>
          </div>
        </div>

        <div class="ts-result-section">
          <h2 class="ts-section-heading">Concept breakdown</h2>
          <div class="ts-concept-list">${conceptHtml}</div>
        </div>

        <div class="ts-result-section">
          <h2 class="ts-section-heading">Question review</h2>
          <div class="ts-review-list">${reviewHtml}</div>
        </div>

        ${renderAttemptHistoryBlock(r.topic.id)}
      </article>
    `;

    wireCopyButtons(root);

    document.getElementById('ts-try-again-btn')?.addEventListener('click', () => {
      startTopicSession(r.topic);
    });
    document.getElementById('ts-result-back-btn')?.addEventListener('click', () => {
      openTopic('', true);
    });
    root.querySelector('.ts-notes-link')?.addEventListener('click', (e) => {
      if (typeof window.openNotesTopic === 'function') {
        e.preventDefault();
        window.openNotesTopic(r.topic.id);
      }
    });
  }

  async function openTopic(topicId, pushUrl = false) {
    state.activeTopicId = topicId || '';
    state.runner = null; // leaving mid-test discards partial attempt

    if (pushUrl && typeof state.onNavigateUrl === 'function') {
      state.onNavigateUrl(state.activeTopicId);
    }

    if (!state.activeTopicId) {
      state.selectedSkillName = '';
      renderTopicList();
      return;
    }

    const topic = state.flatTopics.find(t => t.id === state.activeTopicId);
    if (topic) {
      state.selectedSkillName = topic.skillName || '';
    }
    if (!topic) {
      const root = document.getElementById('tests-root');
      if (root) {
        root.innerHTML = `
          <article class="sb-card">
            <div class="sb-empty-state">
              <div class="sb-empty-icon">🔍</div>
              <h2 class="sb-empty-title">Topic not found</h2>
              <p class="sb-empty-text">We couldn't find a test topic with id "${escapeHtml(state.activeTopicId)}".</p>
              <button type="button" class="sb-btn" id="ts-invalid-back-btn">Back to tests</button>
            </div>
          </article>
        `;
        document.getElementById('ts-invalid-back-btn')?.addEventListener('click', () => openTopic('', true));
      }
      return;
    }

    await startTopicSession(topic);
  }

  async function init({ sb, user, profile, assessments, initialTopicId, onNavigateUrl }) {
    state.sb = sb;
    state.user = user;
    state.profile = profile;
    state.onNavigateUrl = onNavigateUrl;

    const role = profile?.target_role || profile?.goal || '';
    const { skills, flatTopics } = buildSkillAndTopicList(role, assessments);
    state.skills = skills;
    state.flatTopics = flatTopics;

    const root = document.getElementById('tests-root');
    if (root) {
      root.innerHTML = `
        <article class="sb-card">
          <div class="sb-skeleton sb-skel-title"></div>
          <div class="sb-skeleton sb-skel-box"></div>
        </article>
      `;
    }

    try {
      await fetchAttempts();
    } catch (err) {
      console.error('Failed to load test attempts:', err);
      if (root) {
        root.innerHTML = `
          <article class="sb-card">
            <div class="sb-empty-state">
              <div class="sb-empty-icon">⚠️</div>
              <h2 class="sb-empty-title">Could not load tests</h2>
              <p class="sb-empty-text">${escapeHtml(err.message || 'Check that the test_attempts table migration has been applied.')}</p>
              <button type="button" class="sb-btn" id="ts-retry-init-btn">Try again</button>
            </div>
          </article>
        `;
        document.getElementById('ts-retry-init-btn')?.addEventListener('click', () => {
          init({ sb, user, profile, assessments, initialTopicId, onNavigateUrl });
        });
      }
      return;
    }

    await openTopic(initialTopicId || '', false);
  }

  window.TestsTab = {
    hasTestFile,
    init,
    openTopic
  };
})();
