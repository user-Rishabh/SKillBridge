/**
 * SkillBridge — Server-side Foundation Test Scoring Module
 */

const { getSectionQuestionsByIds } = require('./_foundation_bank.js');

function scoreFoundationAttempt({ foundationStage, questionIdsBySection, answersList, startedAt, submittedAt }) {
  const sectionsCfg = foundationStage.sections || [];
  const overallCutoff = Number(foundationStage.pass_threshold ?? 60);
  const sectionCutoff = Number(foundationStage.section_pass_threshold ?? 50);

  const answerMap = new Map();
  for (const ans of answersList || []) {
    answerMap.set(ans.question_id, ans);
  }

  const sectionResults = [];
  const topicMap = new Map();
  let overallCorrect = 0;
  let overallTotal = 0;

  for (const sec of sectionsCfg) {
    const ids = questionIdsBySection?.[sec.id] || [];
    const questions = getSectionQuestionsByIds(sec, ids);

    let secCorrect = 0;
    const secTotal = questions.length;

    for (const q of questions) {
      const ans = answerMap.get(q.id);
      const selected = ans && ans.selected_option !== null && ans.selected_option !== undefined
        ? Number(ans.selected_option)
        : null;
      const isCorrect = selected !== null && selected === Number(q.correct_index);

      if (isCorrect) secCorrect += 1;

      const topicKey = `${sec.title}::${q.topic || 'General'}`;
      if (!topicMap.has(topicKey)) {
        topicMap.set(topicKey, { topic: q.topic || 'General', section: sec.title, correct: 0, total: 0 });
      }
      const tEntry = topicMap.get(topicKey);
      tEntry.total += 1;
      if (isCorrect) tEntry.correct += 1;
    }

    overallCorrect += secCorrect;
    overallTotal += secTotal;

    const pct = secTotal > 0 ? Math.round((secCorrect / secTotal) * 100) : 0;
    sectionResults.push({
      id: sec.id,
      title: sec.title,
      correct: secCorrect,
      total: secTotal,
      percentage: pct
    });
  }

  const overallPercentage = overallTotal > 0 ? Math.round((overallCorrect / overallTotal) * 100) : 0;
  const allSectionsPassed = sectionResults.every(s => s.percentage >= sectionCutoff);
  const passed = overallTotal > 0 && overallPercentage >= overallCutoff && allSectionsPassed;

  const startMs = startedAt ? new Date(startedAt).getTime() : Date.now();
  const endMs = submittedAt ? new Date(submittedAt).getTime() : Date.now();
  const timeUsedSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));

  return {
    overallPercentage,
    overallCorrect,
    overallTotal,
    overallCutoff,
    sectionCutoff,
    passed,
    sections: sectionResults,
    topicBreakdown: Array.from(topicMap.values()),
    timeUsedSeconds
  };
}

module.exports = {
  scoreFoundationAttempt
};
