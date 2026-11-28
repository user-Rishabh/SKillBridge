/**
 * SkillBridge — Notes AI Chat Panel (RAG)
 * Desktop: side panel. Mobile: bottom sheet.
 * Session-only in-memory conversation; calls POST /api/ask with Supabase JWT.
 */

(function () {
  const MAX_LEN = 500;

  let state = {
    sb: null,
    isOpen: false,
    scope: 'topic', // 'topic' | 'all'
    currentTopic: null, // { id, title, skillName }
    messages: [], // [{ role: 'user' | 'assistant', content, sources?: [], isError?: boolean }]
    isLoading: false
  };

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getStarterQuestions() {
    if (state.scope === 'topic' && state.currentTopic?.title) {
      const t = state.currentTopic.title;
      return [
        `Explain ${t} in simple words`,
        `What are the common mistakes in ${t}?`,
        `Give me a placement interview question on ${t}`
      ];
    }
    return [
      'What is the difference between WHERE and HAVING?',
      'How do LEFT JOIN and INNER JOIN differ?',
      'Explain ROW_NUMBER vs RANK vs DENSE_RANK'
    ];
  }

  function setOpen(open) {
    state.isOpen = open;
    const panel = document.getElementById('notes-ai-panel');
    const backdrop = document.getElementById('notes-ai-backdrop');
    if (panel) panel.classList.toggle('open', open);
    if (backdrop) backdrop.classList.toggle('open', open);
    if (open) {
      render();
      setTimeout(() => document.getElementById('notes-ai-input')?.focus(), 100);
    }
  }

  function open({ scope, topic }) {
    if (topic) state.currentTopic = topic;
    if (scope === 'all' || !state.currentTopic?.id) {
      state.scope = 'all';
    } else {
      state.scope = 'topic';
    }
    setOpen(true);
  }

  function setCurrentTopic(topic) {
    state.currentTopic = topic || null;
    if (!state.currentTopic?.id && state.scope === 'topic') {
      state.scope = 'all';
    }
    if (state.isOpen) renderHeader();
  }

  function renderHeader() {
    const topicBtn = document.getElementById('ai-scope-topic-btn');
    const allBtn = document.getElementById('ai-scope-all-btn');
    const topicLabel = document.getElementById('ai-current-topic-label');

    const hasTopic = Boolean(state.currentTopic?.id);
    if (topicBtn) {
      topicBtn.disabled = !hasTopic;
      topicBtn.classList.toggle('active', state.scope === 'topic' && hasTopic);
    }
    if (allBtn) {
      allBtn.classList.toggle('active', state.scope === 'all' || !hasTopic);
    }
    if (topicLabel) {
      topicLabel.textContent = state.scope === 'topic' && hasTopic
        ? `Scoped to: ${state.currentTopic.title}`
        : 'Searching across all indexed notes';
    }
  }

  function wireCopyAndSourceLinks(container) {
    container.querySelectorAll('.md-copy-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const code = btn.getAttribute('data-copy-code') || '';
        try {
          await navigator.clipboard.writeText(code);
          btn.textContent = 'Copied ✓';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        } catch (e) {
          btn.textContent = 'Copy';
        }
      });
    });

    container.querySelectorAll('.ai-source-chip').forEach(link => {
      link.addEventListener('click', (e) => {
        const topicId = link.dataset.topicId;
        if (topicId && typeof window.openNotesTopic === 'function') {
          e.preventDefault();
          window.openNotesTopic(topicId);
        }
      });
    });
  }

  function renderMessages() {
    const body = document.getElementById('notes-ai-messages');
    if (!body) return;

    if (state.messages.length === 0 && !state.isLoading) {
      const starters = getStarterQuestions();
      body.innerHTML = `
        <div class="ai-empty-wrap">
          <div class="ai-empty-badge">✨ Ask from your notes</div>
          <p class="ai-empty-text">
            Ask any question. Answers are grounded in your SkillBridge markdown notes with source links.
          </p>
          <div class="ai-starters">
            ${starters.map(q => `<button type="button" class="ai-starter-btn">${escapeHtml(q)}</button>`).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('.ai-starter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          sendQuestion(btn.textContent);
        });
      });
      return;
    }

    body.innerHTML = '';

    state.messages.forEach(msg => {
      const bubble = document.createElement('div');
      bubble.className = `ai-msg ai-msg-${msg.role}${msg.isError ? ' ai-msg-error' : ''}`;

      if (msg.role === 'user') {
        bubble.textContent = msg.content;
      } else {
        const renderedHtml = window.NotesLoader?.renderMarkdownToHtml
          ? window.NotesLoader.renderMarkdownToHtml(msg.content)
          : `<p>${escapeHtml(msg.content)}</p>`;

        let sourcesHtml = '';
        if (Array.isArray(msg.sources) && msg.sources.length > 0) {
          const chips = msg.sources.map(src => `
            <a
              href="/notes/${encodeURIComponent(src.topic_id)}"
              class="ai-source-chip sb-pill sb-pill-blue"
              data-topic-id="${escapeHtml(src.topic_id)}"
              title="${escapeHtml(src.title)} — ${escapeHtml(src.heading)}"
            >
              📄 ${escapeHtml(src.title)} · ${escapeHtml(src.heading)}
            </a>
          `).join('');
          sourcesHtml = `<div class="ai-sources-row">${chips}</div>`;
        }

        bubble.innerHTML = `<div class="ai-msg-md">${renderedHtml}</div>${sourcesHtml}`;
        wireCopyAndSourceLinks(bubble);
      }

      body.appendChild(bubble);
    });

    if (state.isLoading) {
      const loader = document.createElement('div');
      loader.className = 'ai-msg ai-msg-assistant ai-msg-loading';
      loader.innerHTML = '<span class="ai-dot"></span><span class="ai-dot"></span><span class="ai-dot"></span> Thinking from your notes...';
      body.appendChild(loader);
    }

    body.scrollTop = body.scrollHeight;
  }

  function render() {
    renderHeader();
    renderMessages();
  }

  function showInputHint(msg) {
    const el = document.getElementById('notes-ai-hint');
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? 'block' : 'none';
  }

  async function sendQuestion(presetText) {
    if (state.isLoading) return;

    const input = document.getElementById('notes-ai-input');
    const raw = typeof presetText === 'string' ? presetText : (input?.value || '');
    const question = raw.trim();

    if (!question) {
      showInputHint('Please type a question first.');
      return;
    }
    if (question.length > MAX_LEN) {
      showInputHint(`Question is too long (${question.length}/${MAX_LEN} characters).`);
      return;
    }

    showInputHint('');
    if (input && typeof presetText !== 'string') {
      input.value = '';
      updateCharCount();
    }

    state.messages.push({ role: 'user', content: question });
    state.isLoading = true;
    renderMessages();

    const sendBtn = document.getElementById('notes-ai-send-btn');
    if (sendBtn) sendBtn.disabled = true;

    try {
      const { data: { session } } = await state.sb.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        throw new Error('Your session expired. Please log in again.');
      }

      const payload = { question };
      if (state.scope === 'topic' && state.currentTopic?.id) {
        payload.topic_id = state.currentTopic.id;
      }

      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      state.messages.push({
        role: 'assistant',
        content: data.answer || 'No answer returned.',
        sources: Array.isArray(data.sources) ? data.sources : []
      });
    } catch (err) {
      state.messages.push({
        role: 'assistant',
        content: err.message || 'Could not reach the AI assistant. Please try again.',
        isError: true
      });
    } finally {
      state.isLoading = false;
      if (sendBtn) sendBtn.disabled = false;
      renderMessages();
    }
  }

  function updateCharCount() {
    const input = document.getElementById('notes-ai-input');
    const counter = document.getElementById('notes-ai-char-count');
    if (!input || !counter) return;
    const len = input.value.length;
    counter.textContent = `${len} / ${MAX_LEN}`;
    counter.classList.toggle('over', len > MAX_LEN);
  }

  function init({ sb }) {
    state.sb = sb;

    document.getElementById('notes-ai-close-btn')?.addEventListener('click', () => setOpen(false));
    document.getElementById('notes-ai-backdrop')?.addEventListener('click', () => setOpen(false));

    document.getElementById('notes-ai-clear-btn')?.addEventListener('click', () => {
      state.messages = [];
      showInputHint('');
      renderMessages();
    });

    document.getElementById('ai-scope-topic-btn')?.addEventListener('click', () => {
      if (!state.currentTopic?.id) return;
      state.scope = 'topic';
      render();
    });

    document.getElementById('ai-scope-all-btn')?.addEventListener('click', () => {
      state.scope = 'all';
      render();
    });

    document.getElementById('notes-left-ask-ai-btn')?.addEventListener('click', () => {
      open({ scope: 'all' });
    });

    const form = document.getElementById('notes-ai-form');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      sendQuestion();
    });

    const input = document.getElementById('notes-ai-input');
    input?.addEventListener('input', () => {
      showInputHint('');
      updateCharCount();
    });

    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendQuestion();
      }
    });
  }

  window.NotesChat = {
    init,
    open,
    setCurrentTopic
  };
})();
