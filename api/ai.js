const MAX_MESSAGE_LENGTH = 12000;
const requestWindows = new Map();

async function authenticate(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token || !process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return false;
  const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user.id || null;
}

function withinRequestLimit(userId) {
  const now = Date.now();
  const windowStart = Math.floor(now / 60000) * 60000;
  const current = requestWindows.get(userId);
  const count = current?.windowStart === windowStart ? current.count : 0;
  if (count >= 20) return false;
  requestWindows.set(userId, { windowStart, count: count + 1 });
  return true;
}

function boundedMessages(input) {
  if (!Array.isArray(input)) return [];
  return input.slice(-12).filter(item => ['system', 'user', 'assistant'].includes(item?.role) && typeof item.content === 'string')
    .map(item => ({ role: item.role, content: item.content.slice(0, MAX_MESSAGE_LENGTH) }));
}

async function openAiCompatible(url, key, models, messages, maxTokens, extraHeaders = {}) {
  for (const model of models) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...extraHeaders },
        body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.3 })
      });
      if (!response.ok) continue;
      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (typeof content === 'string' && content.trim()) return content;
    } catch (error) {
      console.warn('AI provider request failed:', error.message);
    }
  }
  return null;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const userId = await authenticate(req);
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    if (!withinRequestLimit(userId)) return res.status(429).json({ error: 'AI request limit reached. Try again shortly.' });
    const messages = boundedMessages(req.body?.messages);
    if (!messages.some(message => message.role === 'user')) return res.status(400).json({ error: 'A user prompt is required' });
    const maxTokens = Math.min(Math.max(Number(req.body?.maxTokens) || 800, 64), 3000);

    let content = null;
    if (process.env.GROQ_API_KEY) {
      content = await openAiCompatible('https://api.groq.com/openai/v1/chat/completions', process.env.GROQ_API_KEY,
        ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'], messages, maxTokens);
    }
    if (!content && process.env.OPENROUTER_KEY) {
      content = await openAiCompatible('https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_KEY,
        ['meta-llama/llama-3.3-70b-instruct:free', 'google/gemini-2.0-flash-exp:free', 'mistralai/mistral-7b-instruct:free'],
        messages, maxTokens, { 'HTTP-Referer': 'https://skillbridge.app', 'X-Title': 'SkillBridge' });
    }
    if (!content && process.env.GEMINI_KEY) {
      const prompt = messages.filter(message => message.role !== 'system').map(message => `${message.role}: ${message.content}`).join('\n');
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_KEY}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            systemInstruction: { parts: [{ text: messages.find(message => message.role === 'system')?.content || 'You are a helpful learning assistant.' }] },
            generationConfig: { maxOutputTokens: maxTokens, temperature: 0.3 }
          })
        });
        if (response.ok) content = (await response.json()).candidates?.[0]?.content?.parts?.[0]?.text || null;
      } catch (error) { console.warn('Gemini request failed:', error.message); }
    }
    if (!content) return res.status(503).json({ error: 'AI service is not configured or is temporarily unavailable' });
    return res.status(200).json({ content });
  } catch (error) {
    console.error('AI route error:', error);
    return res.status(500).json({ error: 'AI request failed' });
  }
};
