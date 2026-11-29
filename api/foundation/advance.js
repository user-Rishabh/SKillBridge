/**
 * SkillBridge — POST /api/foundation/advance
 * Submits the current section and advances to the next section,
 * or finalizes & scores the whole test if on the last section.
 */

const {
  authenticateUser,
  sbFetch,
  getFoundationStageConfig,
  advanceOrFinalizeAttempt
} = require('../_foundation_db.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in.' });
    }

    const { attemptId, expectedSection, companySlug = 'tcs', track = 'ninja' } = req.body || {};
    if (!attemptId) {
      return res.status(400).json({ error: 'Missing attemptId.' });
    }

    const cfgData = getFoundationStageConfig(companySlug, track);
    if (!cfgData) {
      return res.status(404).json({ error: 'Foundation stage configuration not found.' });
    }
    const { journeyCfg, stage: foundationStage } = cfgData;

    const supabaseUrl = process.env.SUPABASE_URL;
    const attRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_attempts?id=eq.${encodeURIComponent(attemptId)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=*&limit=1`,
      auth.token
    );
    const attempt = Array.isArray(attRes.data) ? attRes.data[0] : null;
    if (!attempt) {
      return res.status(404).json({ error: 'Foundation test attempt not found.' });
    }
    if (attempt.status === 'submitted') {
      return res.status(409).json({
        already_submitted: true,
        error: 'This Foundation test attempt was already submitted.'
      });
    }
    if (expectedSection && attempt.current_section !== expectedSection) {
      return res.status(409).json({
        error: 'Section already advanced.'
      });
    }

    const result = await advanceOrFinalizeAttempt({
      auth,
      attempt,
      foundationStage,
      journeyCfg
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error('POST /api/foundation/advance error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not advance section.' });
  }
};
