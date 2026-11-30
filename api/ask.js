/**
 * SkillBridge — POST /api/ask
 * Server-side RAG endpoint using Google Gemini embeddings + chat and Supabase pgvector.
 */

const MAX_QUESTION_LENGTH = 500;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

// In-memory rolling rate-limit timestamps per userId
const userQuestionTimestamps = new Map();

async function authenticateUser(req) {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  if (!token || !supabaseUrl || !supabaseAnonKey) return null;

  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`
    }
  });

  if (!res.ok) return null;
  const user = await res.json();
  if (!user || !user.id) return null;
  return { userId: user.id, token };
}

function checkRateLimit(userId) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (userQuestionTimestamps.get(userId) || []).filter(ts => ts > cutoff);

  if (recent.length >= RATE_LIMIT_MAX) {
    userQuestionTimestamps.set(userId, recent);
    return false;
  }

  recent.push(now);
  userQuestionTimestamps.set(userId, recent);
  return true;
}

async function embedQuestion(question, apiKey, model, dimension) {
  const candidates = [...new Set([model, 'gemini-embedding-001', 'text-embedding-004'].filter(Boolean))];
  let lastErr = '';

  for (const m of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:embedContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${m}`,
        content: { parts: [{ text: question }] },
        outputDimensionality: dimension
      })
    });

    if (res.ok) {
      const data = await res.json();
      const values = data?.embedding?.values;
      if (Array.isArray(values) && values.length > 0) {
        return `[${values.join(',')}]`;
      }
    }

    lastErr = `(${res.status}) ${await res.text()}`;
    if (res.status !== 404) break;
  }

  throw new Error(`Gemini embedding error ${lastErr}`);
}

async function retrieveChunks(supabaseUrl, anonKey, userToken, queryEmbedding, topicId) {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/match_note_chunks`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query_embedding: queryEmbedding,
      match_count: 5,
      filter_topic_id: topicId || null
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 404 || errText.includes('PGRST202') || errText.includes('match_note_chunks')) {
      const err = new Error('Notes are not indexed yet. Run the RAG SQL migration in Supabase and then run "npm run index-notes".');
      err.notIndexed = true;
      throw err;
    }
    throw new Error(`Vector search error (${res.status}): ${errText}`);
  }

  return (await res.json()) || [];
}

async function hasAnyIndexedChunks(supabaseUrl, anonKey, userToken) {
  const res = await fetch(`${supabaseUrl}/rest/v1/note_chunks?select=id&limit=1`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${userToken}`
    }
  });
  if (!res.ok) return false;
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0;
}

async function generateRagAnswer(question, chunks, apiKey, chatModel) {
  const contextText = chunks.length > 0
    ? chunks
        .map((c, idx) => `[Source ${idx + 1}: ${c.title} > ${c.heading} (${c.topic_id})]\n${c.content}`)
        .join('\n\n---\n\n')
    : 'NO RELEVANT NOTES CONTEXT FOUND.';

  const systemPrompt = [
    'You are SkillBridge AI, a placement-focused study assistant.',
    'Follow these rules strictly:',
    '1. Answer ONLY from the provided notes context, in simple language, with short code examples when relevant.',
    '2. Never invent facts or use outside knowledge.',
    '3. If the provided notes context does not cover the question (or is empty), reply ONLY with: "This is not covered in your notes yet. Please ask questions related to your SkillBridge study notes." Do NOT provide any outside or general-knowledge answer.'
  ].join('\n');

  const userPrompt = `Notes context:\n${contextText}\n\nStudent question: ${question}`;

  const candidates = [...new Set([chatModel, 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-flash'].filter(Boolean))];
  let lastErr = '';

  for (const m of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 900
        }
      })
    });

    if (res.ok) {
      const data = await res.json();
      const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (answer && answer.trim()) return answer.trim();
    }

    lastErr = `(${res.status}) ${await res.text()}`;
    if (res.status !== 404) break;
  }

  throw new Error(`Gemini chat error ${lastErr}`);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Authentication required. Please log in again.' });
    }

    if (!checkRateLimit(auth.userId)) {
      return res.status(429).json({
        rateLimited: true,
        error: 'You have reached the limit of 20 questions per hour. Please try again later.'
      });
    }

    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!rawQuestion) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }
    if (rawQuestion.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({ error: `Question must be ${MAX_QUESTION_LENGTH} characters or fewer.` });
    }

    const topicId = typeof req.body?.topic_id === 'string' ? req.body.topic_id.trim() : '';

    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
    const GEMINI_KEY = process.env.GEMINI_KEY;
    const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash';
    const EMBED_MODEL = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
    const EMBED_DIM = parseInt(process.env.GEMINI_EMBEDDING_DIMENSION || '768', 10);

    if (!GEMINI_KEY || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
      return res.status(503).json({ error: 'AI service is not configured on the server.' });
    }

    const queryEmbedding = await embedQuestion(rawQuestion, GEMINI_KEY, EMBED_MODEL, EMBED_DIM);
    const chunks = await retrieveChunks(SUPABASE_URL, SUPABASE_ANON_KEY, auth.token, queryEmbedding, topicId || null);

    if (chunks.length === 0) {
      const anyIndexed = await hasAnyIndexedChunks(SUPABASE_URL, SUPABASE_ANON_KEY, auth.token);
      if (!anyIndexed) {
        return res.status(503).json({
          notIndexed: true,
          error: 'Notes have not been indexed yet. Run "npm run index-notes" to enable AI answers.'
        });
      }
    }

    // Strictly answer only from notes; if no relevant chunks match, do not call Gemini for outside knowledge
    const relevantChunks = chunks.filter(c => Number(c.similarity || 0) >= 0.35);
    if (relevantChunks.length === 0) {
      return res.status(200).json({
        answer: 'This is not covered in your notes yet. Please ask questions related to your SkillBridge study notes.',
        sources: []
      });
    }
    const answer = await generateRagAnswer(rawQuestion, relevantChunks, GEMINI_KEY, CHAT_MODEL);

    const seenSources = new Set();
    const sources = [];
    const notesCovered = !answer.startsWith('This is not covered in your notes yet');

    if (notesCovered) {
      for (const c of relevantChunks) {
        const key = `${c.topic_id}::${c.heading}`;
        if (!seenSources.has(key)) {
          seenSources.add(key);
          sources.push({
            topic_id: c.topic_id,
            title: c.title,
            heading: c.heading
          });
        }
      }
    }

    return res.status(200).json({ answer, sources });
  } catch (err) {
    console.error('/api/ask error:', err);
    if (err.notIndexed) {
      return res.status(503).json({ notIndexed: true, error: err.message });
    }
    return res.status(500).json({ error: 'Could not generate an answer right now. Please try again.' });
  }
};
