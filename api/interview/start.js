/**
 * SkillBridge — POST /api/interview/start
 * Verifies user & Stage 2 (Foundation) passed, enforces 1 active session + daily rate limit,
 * mints a short-lived Gemini Live ephemeral token locked to model + system prompt,
 * and creates an interview_sessions row.
 */

const fs = require('fs');
const path = require('path');
const { GoogleGenAI, Modality } = require('@google/genai');
const cfg = require('../_interview_config.js');
const { authenticateUser, sbFetch } = require('../_foundation_db.js');
const { loadInterviewPlan, generateInterviewerTurn } = require('../_interview_llm.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await authenticateUser(req);
    if (!auth) {
      return res.status(401).json({ error: 'Please sign in to start the practice interview.' });
    }

    const body = req.body || {};
    const companySlug = String(body.companySlug || 'tcs').toLowerCase();
    const track = String(body.track || 'ninja').toLowerCase();
    const stageId = 'interview_technical_managerial';
    const supabaseUrl = process.env.SUPABASE_URL;

    // 1. Verify journey exists
    const journeyRes = await sbFetch(
      `${supabaseUrl}/rest/v1/placement_journeys?user_id=eq.${encodeURIComponent(auth.userId)}&company_slug=eq.${encodeURIComponent(companySlug)}&track=eq.${encodeURIComponent(track)}&select=*&limit=1`,
      auth.token
    );
    const journey = Array.isArray(journeyRes.data) ? journeyRes.data[0] : null;
    if (!journey) {
      return res.status(403).json({ error: 'Start the TCS Ninja practice journey and pass earlier stages first.' });
    }

    // 2. Server-side check: Stage 2 (Foundation) must be passed
    const passRes = await sbFetch(
      `${supabaseUrl}/rest/v1/journey_stage_results?journey_id=eq.${encodeURIComponent(journey.id)}&user_id=eq.${encodeURIComponent(auth.userId)}&stage=eq.foundation&passed=eq.true&select=id&limit=1`,
      auth.token
    );
    if (!Array.isArray(passRes.data) || passRes.data.length === 0) {
      return res.status(403).json({ error: 'Pass the Foundation stage first to unlock the Technical & Managerial interview.' });
    }

    // 3. Enforce only one active session per user (auto-expire stale sessions past hard cap + 60s)
    const activeRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_sessions?user_id=eq.${encodeURIComponent(auth.userId)}&status=eq.active&select=id,started_at`,
      auth.token
    );
    const activeList = Array.isArray(activeRes.data) ? activeRes.data : [];
    const staleCutoffMs = Date.now() - (cfg.HARD_CAP_SECONDS + 60) * 1000;

    for (const active of activeList) {
      if (new Date(active.started_at).getTime() < staleCutoffMs) {
        await sbFetch(
          `${supabaseUrl}/rest/v1/interview_sessions?id=eq.${encodeURIComponent(active.id)}&user_id=eq.${encodeURIComponent(auth.userId)}`,
          auth.token,
          {
            method: 'PATCH',
            body: JSON.stringify({
              status: 'aborted',
              ended_at: new Date().toISOString(),
              end_reason: 'timeout'
            })
          }
        );
      } else {
        return res.status(409).json({
          active_session_id: active.id,
          error: 'You already have an active interview session open. Please finish or close it first.'
        });
      }
    }

    // 4. Daily rate limit: MAX_SESSIONS_PER_DAY per user per 24h
    const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recentRes = await sbFetch(
      `${supabaseUrl}/rest/v1/interview_sessions?user_id=eq.${encodeURIComponent(auth.userId)}&started_at=gte.${encodeURIComponent(dayAgoIso)}&select=id`,
      auth.token
    );
    const recentCount = Array.isArray(recentRes.data) ? recentRes.data.length : 0;
    if (recentCount >= cfg.MAX_SESSIONS_PER_DAY) {
      return res.status(429).json({
        error: `Daily limit reached: you can run up to ${cfg.MAX_SESSIONS_PER_DAY} practice interviews per day.`
      });
    }

    // 5. Branch on VOICE_PROVIDER ("browser" vs "gemini_live")
    if (cfg.VOICE_PROVIDER === 'browser') {
      const plan = loadInterviewPlan(null);
      const createRes = await sbFetch(`${supabaseUrl}/rest/v1/interview_sessions`, auth.token, {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: auth.userId,
          journey_id: journey.id,
          stage: stageId,
          status: 'active',
          plan
        })
      });
      if (!createRes.ok || !Array.isArray(createRes.data) || !createRes.data[0]) {
        const msg = createRes.data?.message || createRes.data?.error || `HTTP ${createRes.status}`;
        throw new Error(`Could not create interview session record (${msg}).`);
      }

      const session = createRes.data[0];
      const promptPath = path.resolve(__dirname, '..', '..', cfg.INTERVIEWER_PROMPT_PATH);
      const systemPrompt = fs.existsSync(promptPath)
        ? fs.readFileSync(promptPath, 'utf8').trim()
        : 'You are a professional warm TCS Ninja interviewer.';

      const opening = await generateInterviewerTurn({
        systemPrompt,
        plan,
        turns: [],
        elapsedSeconds: 0,
        questionCount: 0,
        maxQuestions: cfg.MAX_QUESTIONS_PER_SESSION,
        closingTimeSeconds: cfg.CLOSING_TIME_SECONDS,
        forceClosing: false,
        apiKey: process.env.GEMINI_KEY,
        model: cfg.TEXT_MODEL
      });

      const openingSay = opening.response?.say || 'Welcome to your TCS Ninja practice interview on SkillBridge. Please introduce yourself briefly.';

      await sbFetch(`${supabaseUrl}/rest/v1/interview_turns`, auth.token, {
        method: 'POST',
        body: JSON.stringify({
          session_id: session.id,
          user_id: auth.userId,
          seq: 1,
          speaker: 'interviewer',
          text: openingSay,
          input_mode: 'voice',
          needs_review: false
        })
      });

      return res.status(200).json({
        voice_provider: 'browser',
        session,
        opening_turn: {
          seq: 1,
          speaker: 'interviewer',
          say: openingSay,
          type: opening.response?.type || 'question',
          question_id: opening.response?.question_id || 'intro-1'
        },
        text_model: cfg.TEXT_MODEL,
        closing_time_seconds: cfg.CLOSING_TIME_SECONDS,
        hard_stop_seconds: cfg.HARD_CAP_SECONDS,
        browser_config: {
          ttsRate: cfg.BROWSER_TTS_RATE,
          sttLang: cfg.BROWSER_STT_LANG,
          silenceCountdownSeconds: cfg.SILENCE_COUNTDOWN_SECONDS,
          minWordsToSubmit: cfg.MIN_WORDS_TO_SUBMIT,
          noSpeechPromptSeconds: cfg.NO_SPEECH_PROMPT_SECONDS,
          noSpeechRepeatSeconds: cfg.NO_SPEECH_REPEAT_SECONDS,
          sttRestartDelayMs: cfg.STT_RESTART_DELAY_MS
        },
        debug_interview: cfg.DEBUG_INTERVIEW
      });
    }

    // Legacy Gemini Live provider ("gemini_live")
    // Load interviewer prompt from file
    const promptPath = path.resolve(__dirname, '..', '..', cfg.PROMPT_RELATIVE_PATH);
    if (!fs.existsSync(promptPath)) {
      return res.status(500).json({ error: 'Interviewer prompt file is missing.' });
    }
    const systemInstruction = fs.readFileSync(promptPath, 'utf8').trim();

    const geminiKey = process.env.GEMINI_KEY;
    if (!geminiKey) {
      return res.status(500).json({ error: 'Server AI configuration is missing.' });
    }

    // 6. Mint short-lived ephemeral token locking model & system instructions
    let ephemeralToken;
    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { apiVersion: 'v1alpha' }
      });

      const nowMs = Date.now();
      const tokenResp = await ai.authTokens.create({
        config: {
          uses: 5, // allows seamless session-resumption reconnects within the session window
          expireTime: new Date(nowMs + (cfg.HARD_CAP_SECONDS + 180) * 1000).toISOString(),
          newSessionExpireTime: new Date(nowMs + (cfg.HARD_CAP_SECONDS + 120) * 1000).toISOString(),
          liveConnectConstraints: {
            model: cfg.LIVE_MODEL,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: cfg.LIVE_VOICE_NAME
                  }
                }
              },
              systemInstruction,
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              sessionResumption: {},
              contextWindowCompression: {
                triggerTokens: '16000',
                slidingWindow: { targetTokens: '8000' }
              }
            }
          }
        }
      });
      ephemeralToken = tokenResp?.name;
      if (!ephemeralToken) {
        throw new Error('Empty ephemeral token returned.');
      }
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted') || msg.includes('capacity') || msg.includes('503')) {
        return res.status(503).json({
          error: 'All interview slots are busy right now, please try again in a few minutes.'
        });
      }
      console.error('Ephemeral token creation error:', err.message);
      return res.status(502).json({
        error: 'Could not prepare the voice interview session. Please try again.'
      });
    }

    // 7. Create interview_sessions row
    const createRes = await sbFetch(`${supabaseUrl}/rest/v1/interview_sessions`, auth.token, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        user_id: auth.userId,
        journey_id: journey.id,
        stage: stageId,
        status: 'active'
      })
    });
    if (!createRes.ok || !Array.isArray(createRes.data) || !createRes.data[0]) {
      throw new Error('Could not create interview session record.');
    }

    const session = createRes.data[0];

    return res.status(200).json({
      session,
      ws_url: cfg.LIVE_WS_URL,
      ephemeral_token: ephemeralToken,
      model: cfg.LIVE_MODEL,
      voice_name: cfg.LIVE_VOICE_NAME,
      language: cfg.LIVE_LANGUAGE,
      hard_cap_seconds: cfg.HARD_CAP_SECONDS,
      wrap_up_at_seconds: cfg.WRAP_UP_AT_SECONDS,
      vad_config: {
        startOfSpeechSensitivity: cfg.VAD_START_SENSITIVITY,
        endOfSpeechSensitivity: cfg.VAD_END_SENSITIVITY,
        silenceDurationMs: cfg.VAD_SILENCE_DURATION_MS,
        prefixPaddingMs: cfg.VAD_PREFIX_PADDING_MS,
        activityHandling: cfg.ALLOW_INTERRUPTIONS ? 'START_OF_ACTIVITY_INTERRUPTS' : 'NO_INTERRUPTION',
        allowInterruptions: cfg.ALLOW_INTERRUPTIONS,
        speakerPlayingMicGate: cfg.SPEAKER_PLAYING_MIC_GATE
      },
      debug_interview: cfg.DEBUG_INTERVIEW
    });
  } catch (err) {
    console.error('POST /api/interview/start error:', err.message);
    return res.status(500).json({ error: err.message || 'Could not start interview session.' });
  }
};
