/**
 * SkillBridge — POST /api/interview/turns
 * Saves batched transcript turns incrementally to interview_turns.
 * Never logs transcript text to server console.
 */

const { authenticateUser, sbFetch } = require('../_foundation_db.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in.' });
    }

    const { sessionId, turns } = req.body || {};
    if (!sessionId || !Array.isArray(turns) || turns.length === 0) {
      return res.status(400).json({ error: 'Missing sessionId or turns.' });
    }

    const supabaseUrl = process.env.SUPABASE_URL;

    // Verify session ownership
    const sessRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=id&limit=1`,
      auth.token
    );
    if (!Array.isArray(sessRes.data) || sessRes.data.length === 0) {
      return res.status(404).json({ error: 'Interview session not found.' });
    }

    const isMostlyDevanagari = (str) => {
      const letters = String(str || '').replace(/[\s\d\p{P}]/gu, '');
      if (!letters) return false;
      const devanagariMatches = letters.match(/[\u0900-\u097F]/g) || [];
      return (devanagariMatches.length / letters.length) > 0.3;
    };

    const rows = turns
      .filter(t => t && Number.isInteger(Number(t.seq)) && Number(t.seq) >= 1 && (t.speaker === 'interviewer' || t.speaker === 'candidate'))
      .map(t => {
        const cleanText = String(t.text || '').trim();
        return {
          session_id: sessionId,
          user_id: auth.userId,
          seq: Number(t.seq),
          speaker: t.speaker,
          text: cleanText,
          needs_review: isMostlyDevanagari(cleanText)
        };
      })
      .filter(r => r.text.length > 0);

    if (rows.length === 0) {
      return res.status(200).json({ saved: 0 });
    }

    const upsertRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_turns?on_conflict=session_id,seq`,
      auth.token,
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(rows)
      }
    );

    if (!upsertRes.ok) {
      throw new Error('Could not save interview transcript turns.');
    }

    return res.status(200).json({ saved: rows.length });
  } catch (err) {
    console.error('POST /api/interview/turns error:', err.message);
    return res.status(500).json({ error: 'Could not save transcript turns.' });
  }
};
