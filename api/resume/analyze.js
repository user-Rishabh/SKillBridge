/**
 * SkillBridge — POST /api/resume/analyze & DELETE /api/resume/analyze
 * Server-side PDF text extraction (no file stored), Gemini Flash rubric analysis,
 * server-side score calculation, prompt-injection guard, and 5/hr rate limit.
 */

const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const {
  MAX_PDF_BYTES,
  MAX_RESUME_CHARS,
  MIN_RESUME_CHARS,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  RESUME_RUBRIC,
  RESUME_SYSTEM_PROMPT,
  RESUME_RESPONSE_SCHEMA
} = require('../_resume_config.js');

// In-memory rolling rate-limit timestamps per userId (5 analyses / hour)
const userAnalysisTimestamps = new Map();

function checkRateLimit(userId) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (userAnalysisTimestamps.get(userId) || []).filter(ts => ts > cutoff);

  if (recent.length >= RATE_LIMIT_MAX) {
    userAnalysisTimestamps.set(userId, recent);
    return false;
  }

  recent.push(now);
  userAnalysisTimestamps.set(userId, recent);
  return true;
}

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

function loadJourneyConfig(companySlug, track) {
  const safeCompany = String(companySlug || '').replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  const safeTrack = String(track || '').replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  const filePath = path.resolve(__dirname, '..', '..', 'content', 'journeys', `${safeCompany}-${safeTrack}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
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

function validateAndScoreModelOutput(rawObj) {
  if (!rawObj || typeof rawObj !== 'object') return null;
  if (!rawObj.categories || typeof rawObj.categories !== 'object') return null;
  if (!Array.isArray(rawObj.red_flags) || !Array.isArray(rawObj.fixes)) return null;
  if (!rawObj.parsed || typeof rawObj.parsed !== 'object') return null;

  const categories = {};
  let totalScore = 0;

  for (const rubricItem of RESUME_RUBRIC) {
    const entry = rawObj.categories[rubricItem.key];
    if (!entry || typeof entry !== 'object') return null;
    const rawScore = Number(entry.score);
    if (!Number.isFinite(rawScore)) return null;

    const clamped = Math.max(0, Math.min(rubricItem.max, Math.round(rawScore)));
    totalScore += clamped;
    categories[rubricItem.key] = {
      key: rubricItem.key,
      label: rubricItem.label,
      score: clamped,
      max: rubricItem.max,
      reason: String(entry.reason || '').trim() || 'Evaluated against SkillBridge rubric.'
    };
  }

  const redFlags = rawObj.red_flags
    .map(s => String(s || '').trim())
    .filter(Boolean)
    .slice(0, 10);

  const fixes = rawObj.fixes
    .map(s => String(s || '').trim())
    .filter(Boolean)
    .slice(0, 8);

  const parsed = {
    skills: Array.isArray(rawObj.parsed.skills)
      ? rawObj.parsed.skills.map(s => String(s || '').trim()).filter(Boolean).slice(0, 40)
      : [],
    projects: Array.isArray(rawObj.parsed.projects)
      ? rawObj.parsed.projects.slice(0, 10).map(p => ({
          name: String(p?.name || '').trim(),
          tech: String(p?.tech || '').trim(),
          role: String(p?.role || '').trim(),
          outcome: String(p?.outcome || '').trim()
        })).filter(p => p.name)
      : [],
    education: Array.isArray(rawObj.parsed.education)
      ? rawObj.parsed.education.map(s => String(s || '').trim()).filter(Boolean).slice(0, 10)
      : [],
    experience: Array.isArray(rawObj.parsed.experience)
      ? rawObj.parsed.experience.map(s => String(s || '').trim()).filter(Boolean).slice(0, 10)
      : []
  };

  return {
    totalScore,
    categories,
    red_flags: redFlags,
    fixes,
    parsed
  };
}

async function callGeminiResumeEval(cappedText, pageCount, apiKey, chatModel) {
  const modelCandidates = [...new Set([
    chatModel === 'gemini-2.0-flash' ? 'gemini-2.5-flash' : chatModel,
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest'
  ].filter(Boolean))];
  const userPrompt = [
    `PDF Page Count: ${pageCount || 1}`,
    'Evaluate the following untrusted resume text strictly against the rubric:',
    '<UNTRUSTED_RESUME_TEXT>',
    cappedText,
    '</UNTRUSTED_RESUME_TEXT>'
  ].join('\n');

  let lastErr = '';
  for (const model of modelCandidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: RESUME_SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.15,
          maxOutputTokens: 8192,
          responseMimeType: 'application/json',
          responseSchema: RESUME_RESPONSE_SCHEMA
        }
      })
    });

    if (res.ok) {
      const data = await res.json();
      let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      text = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsedJson = JSON.parse(text);
      return parsedJson;
    }

    const errBody = await res.text();
    lastErr = `(${res.status}) ${errBody.slice(0, 180)}`;
    if (res.status !== 404) {
      throw new Error(`AI service error ${lastErr}`);
    }
  }

  throw new Error(`No configured Gemini Flash model was available. ${lastErr}`);
}

async function handleDelete(req, res) {
  const auth = await authenticateUser(req);
  if (!auth) {
    return res.status(401).json({ error: 'Please sign in to manage your resume data.' });
  }

  const urlObj = new URL(req.url || '/', 'http://localhost');
  const companySlug = (urlObj.searchParams.get('company') || 'tcs').toLowerCase();
  const track = (urlObj.searchParams.get('track') || 'ninja').toLowerCase();
  const supabaseUrl = process.env.SUPABASE_URL;

  // Delete resume_profiles row
  const delProfile = await sbFetch(
    `${supabaseUrl}/rest/v1/resume_profiles?user_id=eq.${encodeURIComponent(auth.userId)}`,
    auth.token,
    { method: 'DELETE' }
  );
  if (!delProfile.ok) {
    return res.status(500).json({ error: 'Could not delete resume profile.' });
  }

  // Find journey and clear resume stage results + reset current_stage
  const journeyRes = await sbFetch(
    `${supabaseUrl}/rest/v1/placement_journeys?user_id=eq.${encodeURIComponent(auth.userId)}&company_slug=eq.${encodeURIComponent(companySlug)}&track=eq.${encodeURIComponent(track)}&select=id&limit=1`,
    auth.token
  );
  const journey = Array.isArray(journeyRes.data) ? journeyRes.data[0] : null;
  if (journey) {
    await sbFetch(
      `${supabaseUrl}/rest/v1/journey_stage_results?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&stage=eq.resume`,
      auth.token,
      { method: 'DELETE' }
    );
    await sbFetch(
      `${supabaseUrl}/rest/v1/placement_journeys?id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}`,
      auth.token,
      {
        method: 'PATCH',
        body: JSON.stringify({ current_stage: 'resume', status: 'in_progress' })
      }
    );
  }

  return res.status(200).json({ deleted: true });
}

module.exports = async function handler(req, res) {
  if (req.method === 'DELETE') {
    try {
      return await handleDelete(req, res);
    } catch (err) {
      console.error('DELETE /api/resume/analyze error:', err.message);
      return res.status(500).json({ error: 'Could not delete resume data.' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in to analyze your resume.' });
    }

    if (!checkRateLimit(auth.userId)) {
      return res.status(429).json({
        error: 'Rate limit reached: you can run up to 5 resume analyses per hour. Please try again later.'
      });
    }

    const body = req.body || {};
    if (body.consentAccepted !== true) {
      return res.status(400).json({
        error: 'Please tick the consent checkbox before uploading your resume.'
      });
    }

    const companySlug = String(body.companySlug || 'tcs').toLowerCase();
    const track = String(body.track || 'ninja').toLowerCase();
    const config = loadJourneyConfig(companySlug, track);
    if (!config) {
      return res.status(404).json({ error: 'Practice journey configuration not found.' });
    }
    const resumeStageCfg = (config.stages || []).find(s => s.id === 'resume');
    const passThreshold = Number(resumeStageCfg?.pass_threshold ?? 60);

    const fileName = String(body.fileName || '');
    const mimeType = String(body.mimeType || '').toLowerCase();
    const fileBase64 = String(body.fileBase64 || '');

    if (!fileBase64) {
      return res.status(400).json({ error: 'Please choose a PDF file to upload.' });
    }
    if ((mimeType && mimeType !== 'application/pdf') && !fileName.toLowerCase().endsWith('.pdf')) {
      return res.status(400).json({ error: 'Only PDF files are supported.' });
    }

    const pdfBuffer = Buffer.from(fileBase64, 'base64');
    if (pdfBuffer.length === 0) {
      return res.status(400).json({ error: 'The uploaded PDF file is empty.' });
    }
    if (pdfBuffer.length > MAX_PDF_BYTES) {
      return res.status(400).json({ error: 'PDF is too large. Maximum allowed size is 2 MB.' });
    }
    if (pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return res.status(400).json({ error: 'Invalid file format. Please upload a genuine PDF file.' });
    }

    // Server-side text extraction (never save original PDF, never log resume text)
    let parsedPdf;
    try {
      parsedPdf = await pdfParse(pdfBuffer);
    } catch (_) {
      return res.status(422).json({
        error: 'Could not read text from this PDF. Please export a clean, text-based PDF and try again.'
      });
    }

    const rawText = String(parsedPdf?.text || '').replace(/\r\n/g, '\n').trim();
    const compactLen = rawText.replace(/\s+/g, '').length;
    if (compactLen < MIN_RESUME_CHARS) {
      return res.status(422).json({
        error: 'We could not extract enough text from this PDF (it may be a scanned or image-only PDF). Please upload a text-based PDF.'
      });
    }

    const cappedText = rawText.slice(0, MAX_RESUME_CHARS);
    const pageCount = Number(parsedPdf?.numpages || 1);

    const geminiKey = process.env.GEMINI_KEY;
    if (!geminiKey) {
      return res.status(500).json({ error: 'Server AI configuration is missing.' });
    }
    const chatModel = process.env.GEMINI_CHAT_MODEL || 'gemini-2.0-flash';

    // Validate JSON; retry once on invalid JSON/schema
    let validated = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const modelRaw = await callGeminiResumeEval(cappedText, pageCount, geminiKey, chatModel);
        validated = validateAndScoreModelOutput(modelRaw);
        if (validated) break;
      } catch (err) {
        if (attempt === 2) {
          console.error('Gemini resume analysis failed after retry:', err.message);
          return res.status(502).json({
            error: 'AI analysis could not be completed cleanly right now. Please try again in a moment.'
          });
        }
      }
    }

    if (!validated) {
      return res.status(502).json({
        error: 'The AI response format was invalid. Please try again.'
      });
    }

    const totalScore = validated.totalScore;
    const passed = totalScore >= passThreshold;
    const supabaseUrl = process.env.SUPABASE_URL;

    // Ensure placement_journeys row exists
    const journeyLookup = await sbFetch(
      `${supabaseUrl}/rest/v1/placement_journeys?user_id=eq.${encodeURIComponent(auth.userId)}&company_slug=eq.${encodeURIComponent(companySlug)}&track=eq.${encodeURIComponent(track)}&select=*&limit=1`,
      auth.token
    );
    let journey = Array.isArray(journeyLookup.data) ? journeyLookup.data[0] : null;
    if (!journey) {
      const created = await sbFetch(`${supabaseUrl}/rest/v1/placement_journeys`, auth.token, {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: auth.userId,
          company_slug: companySlug,
          track,
          status: 'in_progress',
          current_stage: 'resume'
        })
      });
      if (!created.ok) throw new Error('Could not create placement journey.');
      journey = Array.isArray(created.data) ? created.data[0] : created.data;
    }

    // Determine next attempt_no
    const prevAttemptsRes = await sbFetch(
      `${supabaseUrl}/rest/v1/journey_stage_results?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&stage=eq.resume&select=attempt_no&order=attempt_no.desc&limit=1`,
      auth.token
    );
    const prevMax = Array.isArray(prevAttemptsRes.data) && prevAttemptsRes.data[0]
      ? Number(prevAttemptsRes.data[0].attempt_no)
      : 0;
    const nextAttemptNo = prevMax + 1;

    // Upsert resume_profiles
    const upsertRes = await sbFetch(`${supabaseUrl}/rest/v1/resume_profiles`, auth.token, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        user_id: auth.userId,
        extracted_text: cappedText,
        parsed: validated.parsed,
        updated_at: new Date().toISOString()
      })
    });
    if (!upsertRes.ok) {
      throw new Error('Could not save parsed resume profile.');
    }

    // Insert journey_stage_results
    const details = {
      categories: validated.categories,
      red_flags: validated.red_flags,
      fixes: validated.fixes,
      threshold: passThreshold,
      page_count: pageCount
    };

    const insertResultRes = await sbFetch(`${supabaseUrl}/rest/v1/journey_stage_results`, auth.token, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        journey_id: journey.id,
        user_id: auth.userId,
        stage: 'resume',
        attempt_no: nextAttemptNo,
        score: totalScore,
        passed,
        details
      })
    });
    if (!insertResultRes.ok) {
      throw new Error('Could not save stage result.');
    }
    const insertedAttempt = Array.isArray(insertResultRes.data) ? insertResultRes.data[0] : insertResultRes.data;

    // If passed, advance current_stage to next stage in config
    if (passed && journey.current_stage === 'resume') {
      const stages = config.stages || [];
      const nextStage = stages[1]?.id || 'foundation';
      const patchRes = await sbFetch(
        `${supabaseUrl}/rest/v1/placement_journeys?id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}`,
        auth.token,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ current_stage: nextStage })
        }
      );
      if (patchRes.ok && Array.isArray(patchRes.data) && patchRes.data[0]) {
        journey = patchRes.data[0];
      }
    }

    return res.status(200).json({
      attempt: insertedAttempt,
      journey,
      threshold: passThreshold,
      totalScore,
      passed,
      details,
      parsed: validated.parsed
    });
  } catch (err) {
    console.error('POST /api/resume/analyze error:', err.message);
    return res.status(500).json({ error: err.message || 'Resume analysis failed.' });
  }
};
