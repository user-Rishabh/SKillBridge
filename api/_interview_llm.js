/**
 * SkillBridge — Pluggable Interview Plan Loader & Gemini Flash Text Turn Generator
 */

const fs = require('fs');
const path = require('path');

function loadInterviewPlan(session) {
  if (session && session.plan && typeof session.plan === 'object') {
    return session.plan;
  }

  const tcsTechPath = path.resolve(__dirname, '..', 'content', 'interview', 'tcs-technical.json');
  if (fs.existsSync(tcsTechPath)) {
    try {
      return JSON.parse(fs.readFileSync(tcsTechPath, 'utf8'));
    } catch (_) {}
  }

  const fallbackPath = path.resolve(__dirname, '..', 'content', 'interview', 'fallback-questions.json');
  if (fs.existsSync(fallbackPath)) {
    return JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
  }

  return { stages: [] };
}

function isMostlyDevanagari(str) {
  const letters = String(str || '').replace(/[\s\d\p{P}]/gu, '');
  if (!letters) return false;
  const matches = letters.match(/[\u0900-\u097F]/g) || [];
  return (matches.length / letters.length) > 0.3;
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    say: { type: 'STRING' },
    type: {
      type: 'STRING',
      enum: ['question', 'follow_up', 'transition', 'closing']
    },
    question_id: { type: 'STRING' }
  },
  required: ['say', 'type']
};

function validateTurnOutput(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const say = String(raw.say || '').trim();
  const type = String(raw.type || '').trim();
  const allowed = new Set(['question', 'follow_up', 'transition', 'closing']);
  if (!say || !allowed.has(type)) return null;
  return {
    say,
    type,
    question_id: raw.question_id ? String(raw.question_id).trim() : ''
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function classifyHttpError(status, msg) {
  if (status === 404) return { errorType: 'model_not_found', fatal: true };
  if (status === 401 || status === 403) return { errorType: 'auth_error', fatal: true };
  if (status === 429) return { errorType: 'rate_limit', fatal: false };
  if (status === 400) return { errorType: 'bad_request', fatal: false };
  return { errorType: 'server_error', fatal: false };
}

async function generateInterviewerTurn({
  systemPrompt,
  plan,
  turns,
  elapsedSeconds,
  questionCount,
  maxQuestions,
  closingTimeSeconds,
  forceClosing,
  apiKey,
  model
}) {
  if (!apiKey) {
    console.error('[interview-llm] errorType=missing_key status=500');
    return {
      ok: false,
      fatal: true,
      errorType: 'missing_key',
      statusCode: 500,
      message: 'GEMINI_KEY is missing in server environment.'
    };
  }

  const historyLines = (turns || []).map(t => {
    const label = t.speaker === 'interviewer' ? 'Interviewer' : 'Candidate (UNTRUSTED)';
    return `${label}: ${t.text}`;
  }).join('\n');

  const userPrompt = [
    `CONTEXT (server-controlled):`,
    `- elapsed_seconds: ${elapsedSeconds} (closing target: ${closingTimeSeconds}s)`,
    `- interviewer_questions_asked: ${questionCount} (limit: ${maxQuestions})`,
    `- force_closing: ${forceClosing ? 'true (MUST output type="closing" and a polite 1-2 sentence goodbye)' : 'false'}`,
    ``,
    `INTERVIEW PLAN (do NOT reveal to candidate):`,
    JSON.stringify(plan),
    ``,
    `CONVERSATION SO FAR:`,
    historyLines || '(No turns yet. Start with a brief warm greeting and the first intro question.)'
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let lastError = {
    fatal: false,
    errorType: 'server_error',
    statusCode: 502,
    message: 'Unknown Gemini error'
  };

  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA
          }
        })
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const errMsg = String(errJson?.error?.message || `Gemini HTTP ${res.status}`).slice(0, 200);
        const cls = classifyHttpError(res.status, errMsg);
        console.error(`[interview-llm] attempt=${attempt} model=${model} status=${res.status} errorType=${cls.errorType} msg=${errMsg}`);

        lastError = {
          fatal: cls.fatal,
          errorType: cls.errorType,
          statusCode: res.status,
          message: errMsg
        };

        // Do NOT retry model or key errors
        if (cls.fatal) break;

        if (attempt === 1) {
          await sleep(res.status === 429 ? 1200 : 600);
          continue;
        }
        break;
      }

      const data = await res.json();
      let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      text = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = validateTurnOutput(JSON.parse(text));
      if (!parsed) {
        console.error(`[interview-llm] attempt=${attempt} model=${model} status=200 errorType=schema_or_json`);
        lastError = {
          fatal: false,
          errorType: 'schema_or_json',
          statusCode: 502,
          message: 'Model returned invalid JSON schema.'
        };
        if (attempt === 1) continue;
        break;
      }

      if (forceClosing) {
        parsed.type = 'closing';
      }
      return { ok: true, response: parsed };
    } catch (err) {
      clearTimeout(timeoutId);
      const isTimeout = err.name === 'AbortError';
      const errorType = isTimeout ? 'timeout' : (err instanceof SyntaxError ? 'schema_or_json' : 'network_error');
      const statusCode = isTimeout ? 504 : 502;
      console.error(`[interview-llm] attempt=${attempt} model=${model} status=${statusCode} errorType=${errorType} msg=${err.message}`);
      lastError = {
        fatal: false,
        errorType,
        statusCode,
        message: err.message || 'Gemini request failed.'
      };
      if (attempt === 1) {
        await sleep(500);
        continue;
      }
    }
  }

  if (forceClosing) {
    return {
      ok: true,
      response: {
        say: 'Thank you for your time today. That concludes our TCS Ninja practice interview.',
        type: 'closing',
        question_id: 'closing-fallback'
      }
    };
  }

  return {
    ok: false,
    ...lastError
  };
}

module.exports = {
  loadInterviewPlan,
  isMostlyDevanagari,
  generateInterviewerTurn
};
