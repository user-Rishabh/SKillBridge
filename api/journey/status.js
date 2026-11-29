/**
 * SkillBridge — GET /api/journey/status?company=tcs&track=ninja
 * Verifies user, creates placement_journeys row on first visit,
 * and computes stage unlock state on the server.
 */

const fs = require('fs');
const path = require('path');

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

function loadJourneyConfig(companySlug, track) {
  const safeCompany = String(companySlug || '').replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  const safeTrack = String(track || '').replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  const filePath = path.resolve(__dirname, '..', '..', 'content', 'journeys', `${safeCompany}-${safeTrack}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

async function sbFetch(url, token, options = {}) {
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  const res = await fetch(url, {
    ...options,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in to view your placement journey.' });
    }

    const urlObj = new URL(req.url || '/', 'http://localhost');
    const companySlug = (urlObj.searchParams.get('company') || 'tcs').toLowerCase();
    const track = (urlObj.searchParams.get('track') || 'ninja').toLowerCase();

    const config = loadJourneyConfig(companySlug, track);
    if (!config) {
      return res.status(404).json({ error: 'Practice journey configuration not found.' });
    }

    const supabaseUrl = process.env.SUPABASE_URL;

    // 1. Fetch or create placement_journeys row
    const existingRes = await sbFetch(
      `${supabaseUrl}/rest/v1/placement_journeys?user_id=eq.${encodeURIComponent(auth.userId)}&company_slug=eq.${encodeURIComponent(companySlug)}&track=eq.${encodeURIComponent(track)}&select=*&limit=1`,
      auth.token
    );
    if (!existingRes.ok) {
      const msg = existingRes.data?.message || existingRes.data?.error || `Supabase HTTP ${existingRes.status}`;
      throw new Error(`Could not load placement journey (${msg}).`);
    }

    let journey = Array.isArray(existingRes.data) ? existingRes.data[0] : null;
    if (!journey) {
      const firstStageId = config.stages?.[0]?.id || 'resume';
      const createRes = await sbFetch(`${supabaseUrl}/rest/v1/placement_journeys`, auth.token, {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: auth.userId,
          company_slug: companySlug,
          track,
          status: 'in_progress',
          current_stage: firstStageId
        })
      });
      if (!createRes.ok) {
        const msg = createRes.data?.message || createRes.data?.error || `Supabase HTTP ${createRes.status}`;
        throw new Error(`Could not initialize placement journey (${msg}).`);
      }
      journey = Array.isArray(createRes.data) ? createRes.data[0] : createRes.data;
    }

    // 2. Fetch stage results & resume profile existence
    const [resultsRes, profileRes] = await Promise.all([
      sbFetch(
        `${supabaseUrl}/rest/v1/journey_stage_results?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=id,stage,attempt_no,score,passed,details,created_at&order=attempt_no.desc`,
        auth.token
      ),
      sbFetch(
        `${supabaseUrl}/rest/v1/resume_profiles?user_id=eq.${encodeURIComponent(auth.userId)}&select=user_id,parsed,updated_at&limit=1`,
        auth.token
      )
    ]);

    const results = Array.isArray(resultsRes.data) ? resultsRes.data : [];
    const resumeProfile = Array.isArray(profileRes.data) ? profileRes.data[0] || null : null;

    // 3. Server-side stage unlock computation
    const passedStages = new Set(results.filter(r => r.passed).map(r => r.stage));
    const stagesWithState = (config.stages || []).map((stage, idx) => {
      const prevStage = idx > 0 ? config.stages[idx - 1] : null;
      const unlockedByProgress = idx === 0 || (prevStage ? passedStages.has(prevStage.id) : false);
      return {
        ...stage,
        unlocked: unlockedByProgress && Boolean(stage.available),
        unlocked_by_progress: unlockedByProgress,
        passed: passedStages.has(stage.id)
      };
    });

    return res.status(200).json({
      journey,
      config: {
        ...config,
        stages: stagesWithState
      },
      results,
      has_resume_profile: Boolean(resumeProfile),
      resume_updated_at: resumeProfile?.updated_at || null
    });
  } catch (err) {
    console.error('GET /api/journey/status error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not load journey status.' });
  }
};
