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

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA
          }
        })
      });

      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt === 1) {
          await sleep(800);
          continue;
        }
        throw new Error(`Gemini HTTP ${res.status}`);
      }

      const data = await res.json();
      let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      text = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = validateTurnOutput(JSON.parse(text));
      if (!parsed) {
        if (attempt === 1) continue;
        throw new Error('Invalid JSON schema from Gemini');
      }

      if (forceClosing) {
        parsed.type = 'closing';
      }
      return { ok: true, response: parsed };
    } catch (err) {
      if (attempt === 1) {
        await sleep(500);
        continue;
      }
      console.error('Interviewer LLM error after retry:', err.message);
    }
  }

  // Safe fallback keeps session alive or closes cleanly
  if (forceClosing) {
    return {
      ok: false,
      response: {
        say: 'Thank you for your time today. That concludes our TCS Ninja practice interview.',
        type: 'closing',
        question_id: 'closing-fallback'
      }
    };
  }

  return {
    ok: false,
    response: {
      say: 'Sorry, could you repeat that?',
      type: 'follow_up',
      question_id: ''
    }
  };
}

module.exports = {
  loadInterviewPlan,
  isMostlyDevanagari,
  generateInterviewerTurn
};
