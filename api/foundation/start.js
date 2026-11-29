/**
 * SkillBridge — POST /api/foundation/start
 * Enforces Resume stage passed on the server, resumes existing in_progress attempt
 * (auto-advancing if current section timed out), or creates a new attempt.
 */

const { pickQuestionsForAttempt } = require('../_foundation_bank.js');
const {
  authenticateUser,
  sbFetch,
  getFoundationStageConfig,
  advanceOrFinalizeAttempt,
  buildInProgressPayload
} = require('../_foundation_db.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in to take the Foundation test.' });
    }

    const body = req.body || {};
    const companySlug = String(body.companySlug || 'tcs').toLowerCase();
    const track = String(body.track || 'ninja').toLowerCase();

    const cfgData = getFoundationStageConfig(companySlug, track);
    if (!cfgData) {
      return res.status(404).json({ error: 'Foundation stage configuration not found.' });
    }
    const { journeyCfg, stage: foundationStage } = cfgData;
    const sections = foundationStage.sections || [];
    if (sections.length === 0) {
      return res.status(500).json({ error: 'Foundation test sections are not configured.' });
    }

    const supabaseUrl = process.env.SUPABASE_URL;

    // 1. Verify journey exists
    const journeyRes = await sbFetch(
      `${supabaseUrl}/rest/v1/placement_journeys?user_id=eq.${encodeURIComponent(auth.userId)}&company_slug=eq.${encodeURIComponent(companySlug)}&track=eq.${encodeURIComponent(track)}&select=*&limit=1`,
      auth.token
    );
    const journey = Array.isArray(journeyRes.data) ? journeyRes.data[0] : null;
    if (!journey) {
      return res.status(403).json({ error: 'Start the TCS Ninja practice journey and pass the Resume stage first.' });
    }

    // 2. Server-side check: Resume stage must be passed
    const resumePassRes = await sbFetch(
      `${supabaseUrl}/rest/v1/journey_stage_results?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&stage=eq.resume&passed=eq.true&select=id&limit=1`,
      auth.token
    );
    if (!Array.isArray(resumePassRes.data) || resumePassRes.data.length === 0) {
      return res.status(403).json({ error: 'Pass the Resume stage first to unlock the Foundation test.' });
    }

    // 3. Check for existing in_progress attempt
    const activeRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_attempts?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&status=eq.in_progress&select=*&order=started_at.desc&limit=1`,
      auth.token
    );
    let attempt = Array.isArray(activeRes.data) ? activeRes.data[0] : null;

    if (attempt) {
      // If the active section already expired while user was away, advance automatically
      if (Date.now() > new Date(attempt.section_ends_at).getTime()) {
        const result = await advanceOrFinalizeAttempt({
          auth,
          attempt,
          foundationStage,
          journeyCfg
        });
        return res.status(200).json(result);
      }

      const payload = await buildInProgressPayload(auth, attempt, foundationStage);
      return res.status(200).json(payload);
    }

    // 4. Create a new attempt, avoiding previous attempt's questions when possible
    const prevRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_attempts?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&status=eq.submitted&select=question_ids&order=started_at.desc&limit=1`,
      auth.token
    );
    const prevQuestionIds = Array.isArray(prevRes.data) && prevRes.data[0] ? prevRes.data[0].question_ids : {};
    const questionIds = pickQuestionsForAttempt(sections, prevQuestionIds);

    const firstSec = sections[0];
    const now = new Date();
    const endsAt = new Date(now.getTime() + Number(firstSec.duration_minutes || 25) * 60 * 1000);

    const createRes = await sbFetch(`${supabaseUrl}/rest/v1/foundation_attempts`, auth.token, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        journey_id: journey.id,
        user_id: auth.userId,
        status: 'in_progress',
        question_ids: questionIds,
        current_section: firstSec.id,
        section_started_at: now.toISOString(),
        section_ends_at: endsAt.toISOString(),
        started_at: now.toISOString()
      })
    });

    if (!createRes.ok || !Array.isArray(createRes.data) || !createRes.data[0]) {
      const msg = createRes.data?.message || createRes.data?.error || `HTTP ${createRes.status}`;
      throw new Error(`Could not start Foundation test attempt (${msg}).`);
    }

    attempt = createRes.data[0];
    const payload = await buildInProgressPayload(auth, attempt, foundationStage);
    return res.status(200).json(payload);
  } catch (err) {
    console.error('POST /api/foundation/start error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not start Foundation test.' });
  }
};
