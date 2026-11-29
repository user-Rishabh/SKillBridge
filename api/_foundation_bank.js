/**
 * SkillBridge — Server-side Foundation Question Bank Loader & Selector
 * Never exposes correct_index or explanation to the client during an active attempt.
 */

const fs = require('fs');
const path = require('path');

function loadJourneyConfig(companySlug = 'tcs', track = 'ninja') {
  const safeCompany = String(companySlug).replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  const safeTrack = String(track).replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  const filePath = path.resolve(__dirname, '..', 'content', 'journeys', `${safeCompany}-${safeTrack}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function getFoundationStageConfig(companySlug = 'tcs', track = 'ninja') {
  const journeyCfg = loadJourneyConfig(companySlug, track);
  if (!journeyCfg) return null;
  const stage = (journeyCfg.stages || []).find(s => s.id === 'foundation');
  if (!stage) return null;
  return { journeyCfg, stage };
}

function loadSectionBank(bankFile) {
  const safeFile = path.basename(String(bankFile || ''));
  const filePath = path.resolve(__dirname, '..', 'content', 'aptitude', safeFile);
  if (!fs.existsSync(filePath)) return [];
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return Array.isArray(data) ? data : [];
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickQuestionsForAttempt(sections, previousQuestionIds = {}) {
  const pickedIds = {};

  for (const sec of sections) {
    const bank = loadSectionBank(sec.bank_file);
    if (bank.length === 0) {
      throw new Error(`Question bank for "${sec.title}" is empty.`);
    }

    const targetCount = Math.min(Number(sec.question_count || bank.length), bank.length);
    const prevSet = new Set(Array.isArray(previousQuestionIds[sec.id]) ? previousQuestionIds[sec.id] : []);

    const unseen = shuffle(bank.filter(q => !prevSet.has(q.id)));
    const seen = shuffle(bank.filter(q => prevSet.has(q.id)));
    const ordered = [...unseen, ...seen].slice(0, targetCount);

    pickedIds[sec.id] = ordered.map(q => q.id);
  }

  return pickedIds;
}

function getSectionQuestionsByIds(sectionCfg, ids) {
  const bank = loadSectionBank(sectionCfg.bank_file);
  const byId = new Map(bank.map(q => [q.id, q]));
  return (ids || []).map(id => byId.get(id)).filter(Boolean);
}

function sanitizeQuestionForClient(q) {
  return {
    id: q.id,
    section: q.section,
    topic: q.topic,
    difficulty: q.difficulty,
    passage: q.passage || null,
    question: q.question,
    options: Array.isArray(q.options) ? q.options : []
  };
}

module.exports = {
  loadJourneyConfig,
  getFoundationStageConfig,
  loadSectionBank,
  pickQuestionsForAttempt,
  getSectionQuestionsByIds,
  sanitizeQuestionForClient
};
