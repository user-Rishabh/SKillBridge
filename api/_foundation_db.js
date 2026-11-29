/**
 * SkillBridge — Shared Supabase & Attempt-Advancement Helpers for Foundation Test
 */

const {
  getFoundationStageConfig,
  getSectionQuestionsByIds,
  sanitizeQuestionForClient
} = require('./_foundation_bank.js');
const { scoreFoundationAttempt } = require('./_foundation_scoring.js');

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

async function advanceOrFinalizeAttempt({ auth, attempt, foundationStage, journeyCfg }) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const sections = foundationStage.sections || [];
  const currentIdx = sections.findIndex(s => s.id === attempt.current_section);

  if (currentIdx >= 0 && currentIdx < sections.length - 1) {
    const nextSec = sections[currentIdx + 1];
    const now = new Date();
    const endsAt = new Date(now.getTime() + Number(nextSec.duration_minutes || 25) * 60 * 1000);

    const patchRes = await sbFetch(
      `${supabaseUrl}/rest/v1/foundation_attempts?id=eq.${encodeURIComponent(attempt.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&status=eq.in_progress`,
      auth.token,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          current_section: nextSec.id,
          section_started_at: now.toISOString(),
          section_ends_at: endsAt.toISOString()
        })
      }
    );
    if (!patchRes.ok || !Array.isArray(patchRes.data) || !patchRes.data[0]) {
      throw new Error('Could not advance to the next section.');
    }

    const updatedAttempt = patchRes.data[0];
    const sectionState = await buildInProgressPayload(auth, updatedAttempt, foundationStage);
    return sectionState;
  }

  // Finalize & score whole test on server
  const ansRes = await sbFetch(
    `${supabaseUrl}/rest/v1/foundation_answers?attempt_id=eq.${encodeURIComponent(attempt.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=question_id,section,selected_option,marked_for_review`,
    auth.token
  );
  const answersList = Array.isArray(ansRes.data) ? ansRes.data : [];
  const submittedAt = new Date().toISOString();

  const summary = scoreFoundationAttempt({
    foundationStage,
    questionIdsBySection: attempt.question_ids || {},
    answersList,
    startedAt: attempt.started_at,
    submittedAt
  });

  const subRes = await sbFetch(
    `${supabaseUrl}/rest/v1/foundation_attempts?id=eq.${encodeURIComponent(attempt.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&status=eq.in_progress`,
    auth.token,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        status: 'submitted',
        submitted_at: submittedAt
      })
    }
  );
  if (!subRes.ok || !Array.isArray(subRes.data) || !subRes.data[0]) {
    throw new Error('Attempt was already submitted or could not be finalized.');
  }

  // Compute next attempt_no for journey_stage_results
  const prevRes = await sbFetch(
    `${supabaseUrl}/rest/v1/journey_stage_results?journey_id=eq.${encodeURIComponent(attempt.journey_id)}&user_id=eq.${encodeURIComponent(auth.userId)}&stage=eq.foundation&select=attempt_no&order=attempt_no.desc&limit=1`,
    auth.token
  );
  const prevMax = Array.isArray(prevRes.data) && prevRes.data[0] ? Number(prevRes.data[0].attempt_no) : 0;
  const nextAttemptNo = prevMax + 1;

  const details = {
    ...summary,
    foundation_attempt_id: attempt.id
  };

  const insertRes = await sbFetch(`${supabaseUrl}/rest/v1/journey_stage_results`, auth.token, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      journey_id: attempt.journey_id,
      user_id: auth.userId,
      stage: 'foundation',
      attempt_no: nextAttemptNo,
      score: summary.overallPercentage,
      passed: summary.passed,
      details
    })
  });
  if (!insertRes.ok) {
    throw new Error('Could not save Foundation stage result.');
  }

  if (summary.passed) {
    const stages = journeyCfg.stages || [];
    const foundationIdx = stages.findIndex(s => s.id === 'foundation');
    const nextStageId = foundationIdx >= 0 && stages[foundationIdx + 1]
      ? stages[foundationIdx + 1].id
      : 'interview_technical_managerial';

    await sbFetch(
      `${supabaseUrl}/rest/v1/placement_journeys?id=eq.${encodeURIComponent(attempt.journey_id)}&user_id=eq.${encodeURIComponent(auth.userId)}&current_stage=eq.foundation`,
      auth.token,
      {
        method: 'PATCH',
        body: JSON.stringify({ current_stage: nextStageId })
      }
    );
  }

  return {
    status: 'submitted',
    attempt_id: attempt.id,
    stage_result: Array.isArray(insertRes.data) ? insertRes.data[0] : insertRes.data,
    summary
  };
}

async function buildInProgressPayload(auth, attempt, foundationStage) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const sections = foundationStage.sections || [];
  const secIdx = sections.findIndex(s => s.id === attempt.current_section);
  const sectionCfg = sections[secIdx >= 0 ? secIdx : 0];

  const ids = attempt.question_ids?.[sectionCfg.id] || [];
  const rawQuestions = getSectionQuestionsByIds(sectionCfg, ids);
  const questions = rawQuestions.map(sanitizeQuestionForClient);

  const ansRes = await sbFetch(
    `${supabaseUrl}/rest/v1/foundation_answers?attempt_id=eq.${encodeURIComponent(attempt.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&section=eq.${encodeURIComponent(sectionCfg.id)}&select=question_id,selected_option,marked_for_review,updated_at`,
    auth.token
  );
  const answers = Array.isArray(ansRes.data) ? ansRes.data : [];

  return {
    status: 'in_progress',
    attempt_id: attempt.id,
    current_section: sectionCfg.id,
    section_title: sectionCfg.title,
    section_index: secIdx,
    total_sections: sections.length,
    section_started_at: attempt.section_started_at,
    section_ends_at: attempt.section_ends_at,
    server_now: new Date().toISOString(),
    questions,
    answers
  };
}

module.exports = {
  authenticateUser,
  sbFetch,
  getFoundationStageConfig,
  advanceOrFinalizeAttempt,
  buildInProgressPayload
};
