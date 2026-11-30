/**
 * SkillBridge — Centralized Voice Interview Config
 * Supports decoupled browser pipeline ("browser") and legacy Live API ("gemini_live").
 * Put all model names, rates, and turn-detection values here — never hardcode elsewhere.
 */

module.exports = {
  VOICE_PROVIDER: process.env.VOICE_PROVIDER || 'browser', // 'browser' | 'gemini_live'
  TEXT_MODEL: process.env.GEMINI_INTERVIEW_TEXT_MODEL || 'gemini-2.5-flash',
  LIVE_MODEL: process.env.GEMINI_LIVE_MODEL || 'models/gemini-2.5-flash-native-audio-latest',
  LIVE_VOICE_NAME: process.env.GEMINI_LIVE_VOICE || 'Kore',
  LIVE_LANGUAGE: process.env.GEMINI_LIVE_LANGUAGE || 'en-IN',
  LIVE_WS_URL: 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained',

  // Session & Rate Limits
  MAX_SESSIONS_PER_DAY: Number(process.env.INTERVIEW_MAX_SESSIONS_PER_DAY || 3),
  MAX_LLM_CALLS_PER_SESSION: Number(process.env.INTERVIEW_MAX_LLM_CALLS || 30),
  MAX_QUESTIONS_PER_SESSION: Number(process.env.INTERVIEW_MAX_QUESTIONS || 10),
  CLOSING_TIME_SECONDS: Number(process.env.INTERVIEW_CLOSING_TIME_SECONDS || 11 * 60), // 11:00
  HARD_CAP_SECONDS: Number(process.env.INTERVIEW_HARD_CAP_SECONDS || Math.round(12.5 * 60)), // 12:30
  WRAP_UP_AT_SECONDS: Number(process.env.INTERVIEW_WRAP_UP_AT_SECONDS || 11 * 60),

  // Browser Pipeline Settings
  BROWSER_TTS_RATE: Number(process.env.INTERVIEW_TTS_RATE || 0.95),
  BROWSER_STT_LANG: process.env.INTERVIEW_STT_LANG || 'en-IN',
  SILENCE_COUNTDOWN_SECONDS: Number(process.env.INTERVIEW_SILENCE_COUNTDOWN_SECONDS || 4),
  MIN_WORDS_TO_SUBMIT: Number(process.env.INTERVIEW_MIN_WORDS_TO_SUBMIT || 3),
  NO_SPEECH_PROMPT_SECONDS: Number(process.env.INTERVIEW_NO_SPEECH_PROMPT_SECONDS || 10),
  NO_SPEECH_REPEAT_SECONDS: Number(process.env.INTERVIEW_NO_SPEECH_REPEAT_SECONDS || 25),
  STT_RESTART_DELAY_MS: Number(process.env.INTERVIEW_STT_RESTART_DELAY_MS || 300),

  // Prompt paths
  INTERVIEWER_PROMPT_PATH: 'content/interview/prompts/interviewer.md',
  PROMPT_RELATIVE_PATH: 'content/interview/prompts/test.md',

  // Gemini Live VAD & Debug
  VAD_START_SENSITIVITY: process.env.INTERVIEW_VAD_START_SENSITIVITY || 'START_SENSITIVITY_LOW',
  VAD_END_SENSITIVITY: process.env.INTERVIEW_VAD_END_SENSITIVITY || 'END_SENSITIVITY_LOW',
  VAD_SILENCE_DURATION_MS: Number(process.env.INTERVIEW_VAD_SILENCE_DURATION_MS || 1800),
  VAD_PREFIX_PADDING_MS: Number(process.env.INTERVIEW_VAD_PREFIX_PADDING_MS || 300),
  ALLOW_INTERRUPTIONS: process.env.INTERVIEW_ALLOW_INTERRUPTIONS === 'true',
  SPEAKER_PLAYING_MIC_GATE: Number(process.env.INTERVIEW_SPEAKER_MIC_GATE || 0.06),
  DEBUG_INTERVIEW: process.env.DEBUG_INTERVIEW === 'true'
};
