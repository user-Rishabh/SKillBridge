/**
 * SkillBridge — Markdown Notes Indexer (npm run index-notes)
 * Reads /content/notes/*.md, splits by headings into ~300-500 token chunks
 * (keeping headings with their text and code blocks intact), embeds with Gemini,
 * and syncs into Supabase note_chunks using SUPABASE_SERVICE_ROLE_KEY.
 */

const fs = require('fs');
const path = require('path');

function loadEnvFile() {
  const envPath = path.resolve(__dirname, '../.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function parseFrontmatterAndBody(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n');
  const fm = { topic_id: '', skill: '', title: '' };
  let body = text;

  if (text.startsWith('---\n')) {
    const endIdx = text.indexOf('\n---\n', 4);
    if (endIdx !== -1) {
      const fmBlock = text.slice(4, endIdx);
      body = text.slice(endIdx + 5).trim();
      for (const line of fmBlock.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('- ')) continue;
        const colonIdx = trimmed.indexOf(':');
        if (colonIdx !== -1) {
          const k = trimmed.slice(0, colonIdx).trim();
          const v = trimmed.slice(colonIdx + 1).trim();
          if (k in fm) fm[k] = v;
        }
      }
    }
  }
  return { frontmatter: fm, body };
}

/**
 * Approximate token count (~4 chars per token).
 */
function estimateTokens(text) {
  return Math.ceil(String(text || '').length / 4);
}

/**
 * Split markdown body into blocks where fenced code blocks are never split.
 */
function splitIntoAtomicBlocks(sectionText) {
  const lines = sectionText.split('\n');
  const blocks = [];
  let buffer = [];
  let inCode = false;

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (!inCode) {
        if (buffer.length > 0) {
          blocks.push(buffer.join('\n').trim());
          buffer = [];
        }
        inCode = true;
        buffer.push(line);
      } else {
        buffer.push(line);
        blocks.push(buffer.join('\n').trim());
        buffer = [];
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      buffer.push(line);
    } else if (line.trim() === '') {
      if (buffer.length > 0) {
        blocks.push(buffer.join('\n').trim());
        buffer = [];
      }
    } else {
      buffer.push(line);
    }
  }

  if (buffer.length > 0) {
    blocks.push(buffer.join('\n').trim());
  }

  return blocks.filter(Boolean);
}

/**
 * Chunk a markdown note by headings into roughly 300-500 token chunks.
 * Keeps each heading with its text and keeps code blocks intact.
 */
function chunkMarkdownNote(frontmatter, body) {
  const lines = body.split('\n');
  const sections = [];
  let currentHeading = frontmatter.title || 'Overview';
  let currentLines = [];
  let inCode = false;

  for (const line of lines) {
    if (line.trim().startsWith('```')) inCode = !inCode;
    const hMatch = !inCode && line.trim().match(/^##\s+(.+)$/);
    if (hMatch) {
      if (currentLines.join('\n').trim()) {
        sections.push({ heading: currentHeading, text: currentLines.join('\n').trim() });
      }
      currentHeading = hMatch[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }

  if (currentLines.join('\n').trim()) {
    sections.push({ heading: currentHeading, text: currentLines.join('\n').trim() });
  }

  const MIN_TOKENS = 280;
  const MAX_TOKENS = 500;
  const chunks = [];

  for (const sec of sections) {
    const blocks = splitIntoAtomicBlocks(sec.text);
    const headingPrefix = `## ${sec.heading}\n\n`;
    let current = headingPrefix;

    for (const block of blocks) {
      const candidate = current === headingPrefix ? `${headingPrefix}${block}` : `${current}\n\n${block}`;
      if (estimateTokens(candidate) > MAX_TOKENS && current !== headingPrefix) {
        chunks.push({ heading: sec.heading, content: current.trim() });
        current = `${headingPrefix}${block}`;
      } else {
        current = candidate;
      }
    }

    if (current.trim() && current !== headingPrefix.trim()) {
      // Merge small trailing chunk into previous chunk from the same heading if still <= 550 tokens
      const prev = chunks[chunks.length - 1];
      if (
        prev &&
        prev.heading === sec.heading &&
        estimateTokens(current) < MIN_TOKENS &&
        estimateTokens(`${prev.content}\n\n${current.replace(headingPrefix, '')}`) <= 550
      ) {
        prev.content = `${prev.content}\n\n${current.replace(headingPrefix, '')}`.trim();
      } else {
        chunks.push({ heading: sec.heading, content: current.trim() });
      }
    }
  }

  return chunks.map((c, idx) => ({
    topic_id: frontmatter.topic_id,
    skill: frontmatter.skill || 'SQL',
    title: frontmatter.title || frontmatter.topic_id,
    heading: c.heading,
    content: c.content,
    chunk_index: idx
  }));
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateEmbedding(text, apiKey, model, dimension) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text }] },
        outputDimensionality: dimension
      })
    });

    if (res.ok) {
      const data = await res.json();
      const values = data?.embedding?.values;
      if (!Array.isArray(values) || values.length !== dimension) {
        throw new Error(`Expected ${dimension}-dim embedding, got ${values?.length || 0}`);
      }
      return `[${values.join(',')}]`;
    }

    const errText = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      const waitMs = 1500 * Math.pow(2, attempt - 1);
      console.warn(`⏳ Embedding rate-limited/retry (${res.status}), waiting ${waitMs}ms (attempt ${attempt}/5)...`);
      await sleep(waitMs);
      continue;
    }

    throw new Error(`Gemini embedding failed (${res.status}): ${errText}`);
  }
}

async function supabaseRequest(baseUrl, serviceKey, pathAndQuery, options = {}) {
  const res = await fetch(`${baseUrl}/rest/v1/${pathAndQuery}`, {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase REST error (${res.status}): ${errText}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function run() {
  loadEnvFile();

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const GEMINI_KEY = process.env.GEMINI_KEY;
  const EMBED_MODEL = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
  const EMBED_DIM = parseInt(process.env.GEMINI_EMBEDDING_DIMENSION || '768', 10);

  if (!SUPABASE_URL || !SERVICE_KEY || !GEMINI_KEY) {
    console.error('❌ Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_KEY');
    process.exit(1);
  }

  const notesDir = path.resolve(__dirname, '../content/notes');
  if (!fs.existsSync(notesDir)) {
    console.error('❌ Notes directory not found:', notesDir);
    process.exit(1);
  }

  const files = fs.readdirSync(notesDir).filter(f => f.endsWith('.md')).sort();
  console.log(`📚 Found ${files.length} markdown note files. Using ${EMBED_MODEL} (${EMBED_DIM} dims)...`);

  const activeTopicIds = new Set();
  let totalChunks = 0;

  for (const file of files) {
    const raw = fs.readFileSync(path.join(notesDir, file), 'utf8');
    const { frontmatter, body } = parseFrontmatterAndBody(raw);
    const topicId = frontmatter.topic_id || file.replace(/\.md$/, '');
    frontmatter.topic_id = topicId;
    activeTopicIds.add(topicId);

    const chunks = chunkMarkdownNote(frontmatter, body);
    const rows = [];
    for (const chunk of chunks) {
      const embedInput = `${chunk.title} — ${chunk.heading}\n\n${chunk.content}`;
      const embedding = await generateEmbedding(embedInput, GEMINI_KEY, EMBED_MODEL, EMBED_DIM);
      rows.push({
        ...chunk,
        embedding,
        updated_at: new Date().toISOString()
      });
    }

    // Replace chunks for this topic_id cleanly
    await supabaseRequest(
      SUPABASE_URL,
      SERVICE_KEY,
      `note_chunks?topic_id=eq.${encodeURIComponent(topicId)}`,
      { method: 'DELETE' }
    );

    if (rows.length > 0) {
      await supabaseRequest(
        SUPABASE_URL,
        SERVICE_KEY,
        'note_chunks?on_conflict=topic_id,chunk_index',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(rows)
        }
      );
    }

    totalChunks += rows.length;
    console.log(`  ✅ ${topicId}: indexed ${rows.length} chunks`);
  }

  // Remove chunks belonging to deleted note files
  const existing = await supabaseRequest(SUPABASE_URL, SERVICE_KEY, 'note_chunks?select=topic_id');
  const staleTopics = [...new Set((existing || []).map(r => r.topic_id))].filter(id => !activeTopicIds.has(id));
  for (const staleId of staleTopics) {
    await supabaseRequest(
      SUPABASE_URL,
      SERVICE_KEY,
      `note_chunks?topic_id=eq.${encodeURIComponent(staleId)}`,
      { method: 'DELETE' }
    );
    console.log(`  🗑️ Removed stale chunks for deleted note: ${staleId}`);
  }

  console.log(`\n🎉 Indexing complete: ${totalChunks} total chunks across ${activeTopicIds.size} notes.`);
}

if (require.main === module) {
  run().catch(err => {
    console.error('❌ Indexing failed:', err);
    process.exit(1);
  });
}

module.exports = { parseFrontmatterAndBody, chunkMarkdownNote, estimateTokens };
