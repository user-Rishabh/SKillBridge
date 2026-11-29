/**
 * SkillBridge — POST /api/interview/end & DELETE /api/interview/end
 * Closes an active interview session with an end_reason, or deletes user's interview data.
 */

const { authenticateUser, sbFetch } = require('../_foundation_db.js');

module.exports = async function handler(req, res) {
  const auth = await authenticateUser(req);
  if (!auth) {
    return res.status(401).json({ error: 'Please sign in.' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;

  if (req.method === 'DELETE') {
    try {
      const delTurns = await sbFetch(
        `${supabaseUrl}/rest/v1/interview_turns?user_id=eq.${encodeURIComponent(auth.userId)}`,
        auth.token,
        { method: 'DELETE' }
      );
      const delSessions = await sbFetch(
        `${supabaseUrl}/rest/v1/interview_sessions?user_id=eq.${encodeURIComponent(auth.userId)}`,
        auth.token,
        { method: 'DELETE' }
      );
      if (!delTurns.ok || !delSessions.ok) {
        throw new Error('Could not delete interview data.');
      }
      return res.status(200).json({ deleted: true });
    } catch (err) {
      console.error('DELETE /api/interview/end error:', err.message);
      return res.status(500).json({ error: err.message || 'Could not delete interview data.' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { sessionId, endReason = 'user_ended', durationSeconds = 0 } = req.body || {};
    if (!sessionId) {
      return res.status(400).json({ error: 'Missing sessionId.' });
    }

    const allowedReasons = new Set(['completed', 'user_ended', 'timeout', 'error']);
    const safeReason = allowedReasons.has(endReason) ? endReason : 'user_ended';
    const nextStatus = safeReason === 'completed'
      ? 'completed'
      : safeReason === 'error'
        ? 'error'
        : 'aborted';

    const patchRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(auth.userId)}`,
      auth.token,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status: nextStatus,
          ended_at: new Date().toISOString(),
          duration_seconds: Math.max(0, Math.round(Number(durationSeconds) || 0)),
          end_reason: safeReason
        })
      }
    );

    if (!patchRes.ok) {
      throw new Error('Could not close interview session.');
    }

    return res.status(200).json({
      closed: true,
      session: Array.isArray(patchRes.data) ? patchRes.data[0] || null : null
    });
  } catch (err) {
    console.error('POST /api/interview/end error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not close interview session.' });
  }
};
