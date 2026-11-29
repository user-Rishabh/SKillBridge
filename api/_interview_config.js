/**
 * SkillBridge — Centralized Gemini Live Voice Interview Config
 * Single source of truth for model, voice, language, rate limit, and time caps.
 */

module.exports = {
  LIVE_MODEL: process.env.GEMINI_LIVE_MODEL || 'models/gemini-2.5-flash-native-audio-latest',
  LIVE_VOICE_NAME: process.env.GEMINI_LIVE_VOICE || 'Kore',
  LIVE_LANGUAGE: process.env.GEMINI_LIVE_LANGUAGE || 'English (India)',
  LIVE_WS_URL: 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained',
  MAX_SESSIONS_PER_DAY: Number(process.env.INTERVIEW_MAX_SESSIONS_PER_DAY || 3),
  HARD_CAP_SECONDS: Number(process.env.INTERVIEW_HARD_CAP_SECONDS || 12 * 60),
  WRAP_UP_AT_SECONDS: Number(process.env.INTERVIEW_WRAP_UP_AT_SECONDS || 11 * 60),
  PROMPT_RELATIVE_PATH: 'content/interview/prompts/test.md'
};
