/**
 * SkillBridge — POST /api/interview/next-turn
 * Verifies user & session ownership, loads plan + DB history, saves candidate turn,
 * generates interviewer reply via Gemini Flash text model, enforces time/question closing,
 * and saves the interviewer turn.
 */

const fs = require('fs');
const path = require('path');
const cfg = require('../_interview_config.js');
const { authenticateUser, sbFetch } = require('../_foundation_db.js');
const {
  loadInterviewPlan,
  isMostlyDevanagari,
  generateInterviewerTurn
} = require('../_interview_llm.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const reqStartMs = Date.now();

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in.' });
    }

    const { session_id: sessionId, candidate_text: rawCandidateText, input_mode: rawInputMode } = req.body || {};
    if (!sessionId) {
      return res.status(400).json({ error: 'Missing session_id.' });
    }

    const candidateText = String(rawCandidateText || '').trim();
    if (!candidateText) {
      return res.status(400).json({ error: 'Candidate answer text cannot be empty.' });
    }
    const inputMode = rawInputMode === 'text' ? 'text' : 'voice';
    const supabaseUrl = process.env.SUPABASE_URL;

    // 1. Verify session ownership & active status
    const sessRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=*&limit=1`,
      auth.token
    );
    const session = Array.isArray(sessRes.data) ? sessRes.data[0] : null;
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' });
    }
    if (session.status !== 'active') {
      return res.status(409).json({ error: 'This interview session has already ended.' });
    }

    // 2. Load existing turns from DB (never trust client history)
    const turnsRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_turns?session_id=eq.${encodeURIComponent(session.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=seq,speaker,text,created_at&order=seq.asc`,
      auth.token
    );
    const existingTurns = Array.isArray(turnsRes.data) ? turnsRes.data : [];
    const interviewerTurnCount = existingTurns.filter(t => t.speaker === 'interviewer').length;

    // Per-session LLM call cap
    if (interviewerTurnCount >= cfg.MAX_LLM_CALLS_PER_SESSION) {
      return res.status(200).json({
        response: {
          say: 'Thank you for your time today. That concludes our TCS Ninja practice interview.',
          type: 'closing',
          question_id: 'cap-closing'
        },
        latency_ms: Date.now() - reqStartMs,
        elapsed_seconds: Math.round((Date.now() - new Date(session.started_at).getTime()) / 1000)
      });
    }

    const lastSeq = existingTurns.length > 0 ? Number(existingTurns[existingTurns.length - 1].seq) : 0;
    const candidateSeq = lastSeq + 1;

    // 3. Save candidate turn
    const candRow = {
      session_id: session.id,
      user_id: auth.userId,
      seq: candidateSeq,
      speaker: 'candidate',
      text: candidateText,
      input_mode: inputMode,
      needs_review: isMostlyDevanagari(candidateText)
    };
    const saveCandRes = await sbFetch(`${supabaseUrl}/rest/v1/interview_turns`, auth.token, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(candRow)
    });
    if (!saveCandRes.ok) {
      const sbErr = saveCandRes.data?.message || saveCandRes.data?.error || `HTTP ${saveCandRes.status}`;
      console.error(`[interview-next-turn] save_candidate_failed status=${saveCandRes.status} msg=${sbErr}`);
      return res.status(500).json({
        errorType: 'db_error',
        statusCode: saveCandRes.status,
        error: `Could not save candidate turn (${sbErr}).`,
        fatal: false
      });
    }

    // 4. Compute server-side closing condition
    const elapsedSeconds = Math.max(0, Math.round((Date.now() - new Date(session.started_at).getTime()) / 1000));
    const forceClosing =
      elapsedSeconds >= cfg.CLOSING_TIME_SECONDS ||
      interviewerTurnCount >= cfg.MAX_QUESTIONS_PER_SESSION;

    // 5. Load plan & system prompt, call Gemini Flash text model
    const plan = loadInterviewPlan(session);
    const promptPath = path.resolve(__dirname, '..', '..', cfg.INTERVIEWER_PROMPT_PATH);
    const systemPrompt = fs.existsSync(promptPath)
      ? fs.readFileSync(promptPath, 'utf8').trim()
      : 'You are a professional warm TCS Ninja interviewer.';

    const allTurnsForPrompt = [...existingTurns, { seq: candidateSeq, speaker: 'candidate', text: candidateText }];
    const llmResult = await generateInterviewerTurn({
      systemPrompt,
      plan,
      turns: allTurnsForPrompt,
      elapsedSeconds,
      questionCount: interviewerTurnCount,
      maxQuestions: cfg.MAX_QUESTIONS_PER_SESSION,
      closingTimeSeconds: cfg.CLOSING_TIME_SECONDS,
      forceClosing,
      apiKey: process.env.GEMINI_KEY,
      model: cfg.TEXT_MODEL
    });

    if (!llmResult.ok) {
      const httpCode = llmResult.statusCode === 429 ? 429 : 502;
      return res.status(httpCode).json({
        errorType: llmResult.errorType,
        statusCode: llmResult.statusCode,
        error: llmResult.message || 'Interviewer AI request failed.',
        fatal: Boolean(llmResult.fatal)
      });
    }

    const interviewerSeq = candidateSeq + 1;
    const intRow = {
      session_id: session.id,
      user_id: auth.userId,
      seq: interviewerSeq,
      speaker: 'interviewer',
      text: llmResult.response.say,
      input_mode: 'voice',
      needs_review: false
    };
    const saveIntRes = await sbFetch(`${supabaseUrl}/rest/v1/interview_turns`, auth.token, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(intRow)
    });
    if (!saveIntRes.ok) {
      const sbErr = saveIntRes.data?.message || saveIntRes.data?.error || `HTTP ${saveIntRes.status}`;
      console.error(`[interview-next-turn] save_interviewer_failed status=${saveIntRes.status} msg=${sbErr}`);
      return res.status(500).json({
        errorType: 'db_error',
        statusCode: saveIntRes.status,
        error: `Could not save interviewer turn (${sbErr}).`,
        fatal: false
      });
    }

    return res.status(200).json({
      interviewer_turn: Array.isArray(saveIntRes.data) ? saveIntRes.data[0] : saveIntRes.data,
      response: llmResult.response,
      latency_ms: Date.now() - reqStartMs,
      elapsed_seconds: elapsedSeconds
    });
  } catch (err) {
    console.error('POST /api/interview/next-turn error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not process interview turn.' });
  }
};
