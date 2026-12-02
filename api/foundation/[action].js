/**
 * SkillBridge — Dynamic Foundation API router (/api/foundation/[action])
 * Handles:
 *   POST /api/foundation/start
 *   POST /api/foundation/answer
 *   POST /api/foundation/advance
 *   GET  /api/foundation/review?attemptId=...
 *
 * Consolidated into a single serverless function to stay within Vercel Hobby's 12-function limit.
 */

const { pickQuestionsForAttempt, getSectionQuestionsByIds } = require('../_foundation_bank.js');
const {
  authenticateUser,
  sbFetch,
  getFoundationStageConfig,
  advanceOrFinalizeAttempt,
  buildInProgressPayload
} = require('../_foundation_db.js');
const { scoreFoundationAttempt } = require('../_foundation_scoring.js');

async function handleStart(req, res) {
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
}

async function handleAnswer(req, res) {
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
}

async function handleAdvance(req, res) {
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
}

async function handleReview(req, res) {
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
}

const ACTION_HANDLERS = {
  start: handleStart,
  answer: handleAnswer,
  advance: handleAdvance,
  review: handleReview
};

module.exports = async function handler(req, res) {
  const pathAction = new URL(req.url || '/', 'http://localhost').pathname
    .split('/')
    .filter(Boolean)
    .pop();
  const action = String((req.query && req.query.action) || pathAction || '').toLowerCase();
  const fn = ACTION_HANDLERS[action];
  if (!fn) {
    return res.status(404).json({ error: `Unknown foundation action: ${action}` });
  }
  return fn(req, res);
};
