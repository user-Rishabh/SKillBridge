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

const searchWindows = new Map();
function withinSearchLimit(userId) {
  const currentWindow = Math.floor(Date.now() / 60000);
  const existing = searchWindows.get(userId);
  const count = existing?.window === currentWindow ? existing.count : 0;
  if (count >= 40) return false;
  searchWindows.set(userId, { window: currentWindow, count: count + 1 });
  return true;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const userId = await authenticate(req);
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    if (!withinSearchLimit(userId)) return res.status(429).json({ error: 'Resource search limit reached. Try again shortly.' });
    if (!process.env.YOUTUBE_API_KEY) return res.status(503).json({ error: 'Video search is not configured' });
    const query = String(req.query?.q || '').trim().slice(0, 180);
    if (!query) return res.status(400).json({ error: 'A search query is required' });
    const maxResults = Math.min(Math.max(Number(req.query?.maxResults) || 6, 1), 9);
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.search = new URLSearchParams({
      part: 'snippet', q: query, type: 'video', maxResults: String(maxResults), relevanceLanguage: 'en'
    }).toString();
    url.searchParams.set('key', process.env.YOUTUBE_API_KEY);
    const response = await fetch(url);
    if (!response.ok) return res.status(502).json({ error: 'Video search provider failed' });
    return res.status(200).json(await response.json());
  } catch (error) {
    console.error('Resource search error:', error);
    return res.status(500).json({ error: 'Resource search failed' });
  }
};
