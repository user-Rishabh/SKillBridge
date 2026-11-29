/**
 * SkillBridge — GET /api/foundation/review?attemptId=...
 * Returns full question review with correct_index and explanation ONLY after submission.
 */

const { getSectionQuestionsByIds } = require('../_foundation_bank.js');
const { authenticateUser, sbFetch, getFoundationStageConfig } = require('../_foundation_db.js');
const { scoreFoundationAttempt } = require('../_foundation_scoring.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in.' });
    }

    const urlObj = new URL(req.url || '/', 'http://localhost');
    const attemptId = urlObj.searchParams.get('attemptId');
    if (!attemptId) {
      return res.status(400).json({ error: 'Missing attemptId.' });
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
    if (attempt.status !== 'submitted') {
      return res.status(403).json({ error: 'Review is only available after the test is submitted.' });
    }

    const cfgData = getFoundationStageConfig('tcs', 'ninja');
    if (!cfgData) {
      return res.status(404).json({ error: 'Foundation stage configuration not found.' });
    }
    const { stage: foundationStage } = cfgData;

    const ansRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_answers?attempt_id=eq.${encodeURIComponent(attempt.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=question_id,section,selected_option,marked_for_review`,
      auth.token
    );
    const answersList = Array.isArray(ansRes.data) ? ansRes.data : [];
    const ansMap = new Map(answersList.map(a => [a.question_id, a]));

    const summary = scoreFoundationAttempt({
      foundationStage,
      questionIdsBySection: attempt.question_ids || {},
      answersList,
      startedAt: attempt.started_at,
      submittedAt: attempt.submitted_at
    });

    const reviewSections = (foundationStage.sections || []).map(sec => {
      const ids = attempt.question_ids?.[sec.id] || [];
      const questions = getSectionQuestionsByIds(sec, ids).map(q => {
        const ans = ansMap.get(q.id);
        const selectedOption = ans && ans.selected_option !== null && ans.selected_option !== undefined
          ? Number(ans.selected_option)
          : null;
        return {
          id: q.id,
          topic: q.topic,
          difficulty: q.difficulty,
          passage: q.passage || null,
          question: q.question,
          options: q.options,
          selected_option: selectedOption,
          correct_index: q.correct_index,
          explanation: q.explanation,
          is_correct: selectedOption !== null && selectedOption === Number(q.correct_index)
        };
      });
      return {
        id: sec.id,
        title: sec.title,
        questions
      };
    });

    return res.status(200).json({
      attempt_id: attempt.id,
      started_at: attempt.started_at,
      submitted_at: attempt.submitted_at,
      summary,
      reviewSections
    });
  } catch (err) {
    console.error('GET /api/foundation/review error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not load review.' });
  }
};
