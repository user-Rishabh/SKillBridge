/**
 * SkillBridge — POST /api/foundation/answer
 * Saves or updates a single answer / mark-for-review flag.
 * Rejects saves if the attempt is already submitted, wrong section, or section time has expired.
 */

const { authenticateUser, sbFetch } = require('../_foundation_db.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in to save your answer.' });
    }

    const { attemptId, questionId, section, selectedOption, markedForReview } = req.body || {};
    if (!attemptId || !questionId || !section) {
      return res.status(400).json({ error: 'Missing attemptId, questionId, or section.' });
    }

    if (selectedOption !== null && selectedOption !== undefined) {
      const idx = Number(selectedOption);
      if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
        return res.status(400).json({ error: 'Invalid option index.' });
      }
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const attRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_attempts?id=eq.${encodeURIComponent(attemptId)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=*&limit=1`,
      auth.token
    );
    const attempt = Array.isArray(attRes.data) ? attRes.data[0] : null;
    if (!attempt) {
      return res.status(404).json({ error: 'Foundation test attempt not found.' });
    }
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({ error: 'This test attempt has already been submitted.' });
    }
    if (attempt.current_section !== section) {
      return res.status(409).json({ error: 'You cannot modify answers from a completed section.' });
    }

    // Server-side timer authority (+1.5s network grace)
    const endsAtMs = new Date(attempt.section_ends_at).getTime();
    if (Date.now() > endsAtMs + 1500) {
      return res.status(409).json({
        expired: true,
        error: 'Section time has ended. Moving to the next section.'
      });
    }

    const validIds = Array.isArray(attempt.question_ids?.[section]) ? attempt.question_ids[section] : [];
    if (!validIds.includes(questionId)) {
      return res.status(400).json({ error: 'Question does not belong to this section.' });
    }

    const nowIso = new Date().toISOString();
    const upsertRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_answers?on_conflict=attempt_id,question_id`,
      auth.token,
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          attempt_id: attempt.id,
          user_id: auth.userId,
          question_id: questionId,
          section,
          selected_option: selectedOption === undefined ? null : selectedOption,
          marked_for_review: Boolean(markedForReview),
          updated_at: nowIso
        })
      }
    );

    if (!upsertRes.ok) {
      throw new Error('Could not save answer.');
    }

    return res.status(200).json({ saved: true, updated_at: nowIso });
  } catch (err) {
    console.error('POST /api/foundation/answer error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not save answer.' });
  }
};
