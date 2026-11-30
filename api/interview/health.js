/**
 * SkillBridge — GET /api/interview/health
 * Verifies that GEMINI_KEY is present and cfg.TEXT_MODEL responds cleanly.
 * Never exposes the API key.
 */

const cfg = require('../_interview_config.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const startMs = Date.now();
  const apiKey = process.env.GEMINI_KEY;
  const model = cfg.TEXT_MODEL;

  if (!apiKey) {
    return res.status(500).json({
      ok: false,
      model,
      errorType: 'missing_key',
      statusCode: 500,
      message: 'GEMINI_KEY is missing in server environment.',
      latencyMs: Date.now() - startMs
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const gRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 16 }
      })
    });
    clearTimeout(timer);

    const latencyMs = Date.now() - startMs;
    if (!gRes.ok) {
      const errJson = await gRes.json().catch(() => ({}));
      const msg = errJson?.error?.message || `Gemini HTTP ${gRes.status}`;
      const errorType = gRes.status === 404
        ? 'model_not_found'
        : (gRes.status === 401 || gRes.status === 403)
          ? 'auth_error'
          : gRes.status === 429
            ? 'rate_limit'
            : 'server_error';
      return res.status(gRes.status).json({
        ok: false,
        model,
        errorType,
        statusCode: gRes.status,
        message: msg,
        latencyMs
      });
    }

    return res.status(200).json({
      ok: true,
      model,
      voiceProvider: cfg.VOICE_PROVIDER,
      statusCode: 200,
      latencyMs
    });
  } catch (err) {
    return res.status(504).json({
      ok: false,
      model,
      errorType: err.name === 'AbortError' ? 'timeout' : 'network_error',
      statusCode: 504,
      message: err.message || 'Health check failed.',
      latencyMs: Date.now() - startMs
    });
  }
};
