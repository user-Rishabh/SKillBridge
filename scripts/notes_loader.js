/**
 * SkillBridge — Reusable Notes Loader & Markdown Parser
 * Fetches /content/notes/<topic-id>.md, parses frontmatter, and renders
 * placement notes to clean HTML. Designed to be reused by future RAG features.
 */

(function () {
  // Known note files so the left panel can show availability dots without 404 spam
  const AVAILABLE_NOTE_IDS = new Set([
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

  const noteCache = new Map();

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasNoteFile(topicId) {
    return AVAILABLE_NOTE_IDS.has(String(topicId || '').trim());
  }

  /**
   * Parses YAML-like frontmatter + markdown body from a raw .md string.
   */
  function parseNoteMarkdown(rawText) {
    const text = String(rawText || '').replace(/\r\n/g, '\n');
    const frontmatter = {
      topic_id: '',
      skill: '',
      title: '',
      reference_links: []
    };

    let body = text;
    if (text.startsWith('---\n')) {
      const endIdx = text.indexOf('\n---\n', 4);
      if (endIdx !== -1) {
        const fmBlock = text.slice(4, endIdx);
        body = text.slice(endIdx + 5).trim();

        let currentArrayKey = null;
        fmBlock.split('\n').forEach(line => {
          const trimmed = line.trim();
          if (!trimmed) return;

          if (trimmed.startsWith('- ') && currentArrayKey === 'reference_links') {
            frontmatter.reference_links.push(trimmed.slice(2).trim());
            return;
          }

          const colonIdx = trimmed.indexOf(':');
          if (colonIdx !== -1) {
            const key = trimmed.slice(0, colonIdx).trim();
            const val = trimmed.slice(colonIdx + 1).trim();
            if (key === 'reference_links') {
              currentArrayKey = 'reference_links';
              if (val && val !== '[]') {
                frontmatter.reference_links.push(val);
              }
            } else {
              currentArrayKey = null;
              frontmatter[key] = val;
            }
          }
        });
      }
    }

    const words = body.replace(/```[\s\S]*?```/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(1, Math.ceil(words / 180));

    return {
      frontmatter,
      body,
      wordCount: words,
      readingMinutes
    };
  }

  /**
   * Loads and parses /content/notes/<topicId>.md.
   * Returns { status: 'ok', note } | { status: 'missing' } | { status: 'error', error }
   */
  async function loadNoteByTopicId(topicId) {
    const cleanId = String(topicId || '').trim();
    if (!cleanId || !/^[a-z0-9-]+$/i.test(cleanId)) {
      return { status: 'missing' };
    }

    if (noteCache.has(cleanId)) {
      return { status: 'ok', note: noteCache.get(cleanId) };
    }

    if (!hasNoteFile(cleanId)) {
      return { status: 'missing' };
    }

    try {
      const res = await fetch(`/content/notes/${encodeURIComponent(cleanId)}.md`, {
        cache: 'no-cache'
      });
      if (res.status === 404) {
        return { status: 'missing' };
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const raw = await res.text();
      const parsed = parseNoteMarkdown(raw);
      noteCache.set(cleanId, parsed);
      return { status: 'ok', note: parsed };
    } catch (err) {
      console.error('Error loading note:', cleanId, err);
      return { status: 'error', error: err.message || 'Failed to load note.' };
    }
  }

  /**
   * Lightweight SQL / code syntax highlighter for warm light-theme code blocks.
   */
  function highlightCode(code, lang) {
    const escaped = escapeHtml(code);
    const l = String(lang || '').toLowerCase();
    if (l !== 'sql' && l !== 'postgresql' && l !== 'postgres') {
      return escaped;
    }

    const keywords = new Set([
      'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'BETWEEN',
      'LIKE', 'ILIKE', 'ORDER', 'BY', 'ASC', 'DESC', 'NULLS', 'FIRST', 'LAST',
      'DISTINCT', 'LIMIT', 'OFFSET', 'GROUP', 'HAVING', 'AS', 'JOIN', 'INNER',
      'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'ON', 'UNION', 'ALL', 'EXISTS',
      'WITH', 'RECURSIVE', 'OVER', 'PARTITION', 'CASE', 'WHEN', 'THEN', 'ELSE',
      'END', 'TRUE', 'FALSE', 'CREATE', 'TABLE', 'INDEX', 'PRIMARY', 'KEY',
      'FOREIGN', 'REFERENCES', 'UNIQUE', 'CHECK', 'DEFAULT', 'ON', 'DELETE',
      'CASCADE', 'SET', 'BEGIN', 'COMMIT', 'ROLLBACK', 'UPDATE', 'INSERT',
      'INTO', 'VALUES', 'FOR', 'EXPLAIN', 'ANALYZE', 'SERIAL', 'UUID', 'TEXT',
      'INTEGER', 'TIMESTAMPTZ', 'ROWS', 'PRECEDING', 'FOLLOWING', 'CURRENT', 'ROW'
    ]);

    const functions = new Set([
      'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'LOWER', 'UPPER', 'TRIM',
      'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'NOW', 'DATE', 'EXTRACT'
    ]);

    // Tokenize single-line comments, single-quoted strings, numbers, and words
    const tokenRegex = /(--[^\n]*)|(&#39;[^&#]*?(?:&#39;|$))|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
    return escaped.replace(tokenRegex, (match, comment, str, num, word) => {
      if (comment) return `<span class="tok-comment">${comment}</span>`;
      if (str) return `<span class="tok-string">${str}</span>`;
      if (num) return `<span class="tok-number">${num}</span>`;
      if (word) {
        const upper = word.toUpperCase();
        if (keywords.has(upper)) return `<span class="tok-keyword">${word}</span>`;
        if (functions.has(upper)) return `<span class="tok-func">${word}</span>`;
      }
      return match;
    });
  }

  function renderInline(text) {
    let out = escapeHtml(text);
    // Inline code first so formatting inside backticks is untouched
    const codeTokens = [];
    out = out.replace(/`([^`]+)`/g, (_, code) => {
      const token = `__CODE_${codeTokens.length}__`;
      codeTokens.push(`<code class="md-inline-code">${code}</code>`);
      return token;
    });

    // Links [label](url)
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="md-link">${label}</a>`;
    });

    // Bold **text** and Italic *text*
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    codeTokens.forEach((html, idx) => {
      out = out.replace(`__CODE_${idx}__`, html);
    });
    return out;
  }

  /**
   * Converts markdown body into clean HTML with headings, lists, tables,
   * blockquotes, and syntax-highlighted code blocks with copy buttons.
   */
  function renderMarkdownToHtml(markdownBody) {
    const lines = String(markdownBody || '').replace(/\r\n/g, '\n').split('\n');
    const chunks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith('```')) {
        const lang = trimmed.slice(3).trim();
        const codeLines = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        i++; // skip closing ```
        const rawCode = codeLines.join('\n');
        const highlighted = highlightCode(rawCode, lang);
        const langLabel = lang ? lang.toUpperCase() : 'CODE';
        chunks.push(`
          <div class="md-code-wrap">
            <div class="md-code-bar">
              <span class="md-code-lang">${escapeHtml(langLabel)}</span>
              <button type="button" class="md-copy-btn" data-copy-code="${escapeHtml(rawCode)}">Copy</button>
            </div>
            <pre class="md-pre"><code>${highlighted}</code></pre>
          </div>
        `);
        continue;
      }

      // Headings
      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        chunks.push(`<h${level} class="md-h${level}">${renderInline(hMatch[2])}</h${level}>`);
        i++;
        continue;
      }

      // Markdown table
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?[\s:-]+\|/.test(lines[i + 1].trim())) {
        const parseRow = (rowStr) => rowStr.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
        const headers = parseRow(trimmed);
        i += 2; // skip header + separator
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        const ths = headers.map(h => `<th>${renderInline(h)}</th>`).join('');
        const trs = rows.map(r => `<tr>${r.map(c => `<td>${renderInline(c)}</td>`).join('')}</tr>`).join('');
        chunks.push(`<div class="md-table-wrap"><table class="md-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`);
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('> ')) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('> ')) {
          quoteLines.push(renderInline(lines[i].trim().slice(2)));
          i++;
        }
        chunks.push(`<blockquote class="md-quote">${quoteLines.join('<br>')}</blockquote>`);
        continue;
      }

      // Unordered list
      if (/^[-*]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
          i++;
        }
        chunks.push(`<ul class="md-list">${items.join('')}</ul>`);
        continue;
      }

      // Ordered list (supports continuation indented lines like interview answers)
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length) {
          const cur = lines[i].trim();
          if (/^\d+\.\s+/.test(cur)) {
            let itemHtml = renderInline(cur.replace(/^\d+\.\s+/, ''));
            i++;
            while (i < lines.length && lines[i].trim() && !/^\d+\.\s+/.test(lines[i].trim()) && !/^[-*#>`|]/.test(lines[i].trim())) {
              itemHtml += `<br><span class="md-answer-line">${renderInline(lines[i].trim())}</span>`;
              i++;
            }
            items.push(`<li>${itemHtml}</li>`);
          } else {
            break;
          }
        }
        chunks.push(`<ol class="md-list md-olist">${items.join('')}</ol>`);
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|```|> |[-*]\s|\d+\.\s|\|)/.test(lines[i].trim())
      ) {
        paraLines.push(renderInline(lines[i].trim()));
        i++;
      }
      chunks.push(`<p class="md-p">${paraLines.join(' ')}</p>`);
    }

    return chunks.join('\n');
  }

  window.NotesLoader = {
    AVAILABLE_NOTE_IDS,
    hasNoteFile,
    parseNoteMarkdown,
    loadNoteByTopicId,
    renderMarkdownToHtml
  };
})();
