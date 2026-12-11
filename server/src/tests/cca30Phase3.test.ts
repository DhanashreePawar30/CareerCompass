import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type RatingValue,
  type RiasecCode,
} from '../data/cca30/v2/questions.js';
import { type Cca30V2ResponseItem } from '../services/cca30/cca30ValidationService.js';
import { scoreCca30Attempt } from '../services/cca30/cca30ScoringService.js';

function makeGrids(fn: (qNum: number, code: RiasecCode) => RatingValue): Cca30V2ResponseItem[] {
  const out: Cca30V2ResponseItem[] = [];
  for (let i = 7; i <= 12; i++) {
    const qId = `Q${i}`;
    out.push({
      questionId: qId,
      format: 'rating_grid_6',
      ratings: {
        [`${qId}_R`]: fn(i, 'R'),
        [`${qId}_I`]: fn(i, 'I'),
        [`${qId}_A`]: fn(i, 'A'),
        [`${qId}_S`]: fn(i, 'S'),
        [`${qId}_E`]: fn(i, 'E'),
        [`${qId}_C`]: fn(i, 'C'),
      },
    });
  }
  return out;
}

const ALL_APT_WRONG: Cca30V2ResponseItem[] = [
  { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_B' },
  { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_A' },
  { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_A' },
  { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_A' },
  { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_B' },
  { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_A' },
  { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_A' },
  { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_A' },
  { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_A' },
  { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_A' },
];

const ALL_APT_RIGHT: Cca30V2ResponseItem[] = [
  { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_A' },
  { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_C' },
  { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_D' },
  { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_B' },
  { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_A' },
  { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_C' },
  { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_D' },
  { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_B' },
  { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_C' },
  { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_B' },
];

test('Scenario A: All 36 NOT_FOR_ME, all aptitude wrong, explicit Q17 dislikes -> no High/Moderate confidence', () => {
  const res = scoreCca30Attempt({
    responses: [
      ...[1, 2, 3, 4, 5, 6].map((n): Cca30V2ResponseItem => ({ questionId: `Q${n}`, format: 'single_choice', selectedOptionId: `Q${n}_E` })),
      ...makeGrids(() => 'NOT_FOR_ME'),
      { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_BUS', 'Q13_LAW'] },
      { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_BUS', 'Q14_LAW'] },
      { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_BUS' },
      { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_NONE_OF_THESE_YET'] },
      { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_BUS', 'Q17_LAW'] },
      ...ALL_APT_WRONG,
      { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_WORK_LIFE_BALANCE', 'Q28_CREATIVITY'] },
      { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_OUTDOOR_OR_MOBILE' },
      { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_UP_TO_1_YEAR' },
    ],
  });

  assert.equal(res.riasec.dataQualityFlags.uniformRatingPattern, 'ALL_NOT_FOR_ME');
  assert.equal(res.fieldClusters.clusters.BUS.conflictingEvidence, true);
  assert.equal(res.fieldClusters.clusters.LAW.conflictingEvidence, true);
  for (const rec of res.recommendations) {
    assert.ok(
      rec.confidenceLabel === 'Insufficient evidence' || rec.confidenceLabel === 'Exploratory',
      `Unexpected confidence ${rec.confidenceLabel} for ${rec.careerId}`
    );
  }
});

test('Scenario B: All 36 ITS_OKAY, weak field preferences, low aptitude -> uniform neutral caution & no High', () => {
  const res = scoreCca30Attempt({
    responses: [
      ...[1, 2, 3, 4, 5, 6].map((n): Cca30V2ResponseItem => ({ questionId: `Q${n}`, format: 'single_choice', selectedOptionId: `Q${n}_C` })),
      ...makeGrids(() => 'ITS_OKAY'),
      { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TRD', 'Q13_AGR'] },
      { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_HOS', 'Q14_EDU'] },
      { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_LAW' },
      { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_NONE_OF_THESE_YET'] },
      { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN_TO_ALL'] },
      ...ALL_APT_WRONG,
      { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_SECURITY', 'Q28_WORK_LIFE_BALANCE'] },
      { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_DESK_BASED' },
      { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_UP_TO_1_YEAR' },
    ],
  });

  assert.equal(res.riasec.dataQualityFlags.uniformRatingPattern, 'ALL_ITS_OKAY');
  assert.ok(res.riasec.dataQualityFlags.notes.some((n) => n.includes('insufficient differentiation')));
  assert.equal(res.recommendations.some((r) => r.confidenceLabel === 'High'), false);
});

test('Scenario C: All 36 LIKE_A_LOT with conflicting field preferences -> uniform positive caution & no High', () => {
  const res = scoreCca30Attempt({
    responses: [
      ...[1, 2, 3, 4, 5, 6].map((n): Cca30V2ResponseItem => ({ questionId: `Q${n}`, format: 'single_choice', selectedOptionId: `Q${n}_I` })),
      ...makeGrids(() => 'LIKE_A_LOT'),
      { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_ENG'] },
      { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_BUS'] },
      { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_TEC' },
      { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC'] },
      { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_TEC'] },
      ...ALL_APT_RIGHT,
      { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_LEARNING_CHALLENGE', 'Q28_EARNINGS'] },
      { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_DESK_BASED' },
      { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_ABOUT_3_TO_4_YEARS' },
    ],
  });

  assert.equal(res.riasec.dataQualityFlags.uniformRatingPattern, 'ALL_LIKE_A_LOT');
  assert.equal(res.recommendations.some((r) => r.confidenceLabel === 'High'), false);
});

test('Scenario D: Strong RIASEC interest + explicit dislike of matching cluster surfaces conflict & caps below High', () => {
  const res = scoreCca30Attempt({
    responses: [
      ...[1, 2, 3, 4, 5, 6].map((n): Cca30V2ResponseItem => ({ questionId: `Q${n}`, format: 'single_choice', selectedOptionId: `Q${n}_R` })),
      ...makeGrids((_q, d) => (d === 'R' || d === 'I' ? 'LIKE_A_LOT' : 'NOT_FOR_ME')),
      { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_ENG', 'Q13_SCI'] },
      { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_ENG', 'Q14_SCI'] },
      { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_SCI' },
      { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_SCI'] },
      { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_ENG'] },
      ...ALL_APT_RIGHT,
      { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_LEARNING_CHALLENGE', 'Q28_SECURITY'] },
      { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_HANDS_ON_WORKPLACE' },
      { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_ABOUT_3_TO_4_YEARS' },
    ],
  });

  const mech = res.recommendations.find((r) => r.careerId === 'mechanical-engineer');
  assert.ok(mech);
  assert.equal(mech.components.fieldMatch, 'Conflicting evidence (interest + dislike)');
  assert.notEqual(mech.confidenceLabel, 'High');
  assert.ok(mech.evidenceBreakdown.negativeInterestEvidence.length > 0);
  assert.match(mech.explanation, /conflicting evidence/i);
});

test('Scenario E & F: Strong field interest + low exposure across all 6 RIASEC dimensions caps below High', () => {
  const res = scoreCca30Attempt({
    responses: [
      ...[1, 2, 3, 4, 5, 6].map((n): Cca30V2ResponseItem => ({ questionId: `Q${n}`, format: 'single_choice', selectedOptionId: `Q${n}_I` })),
      ...makeGrids(() => 'HAVENT_TRIED'),
      { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_SCI'] },
      { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_SCI'] },
      { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_TEC' },
      { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC'] },
      { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN_TO_ALL'] },
      ...ALL_APT_RIGHT,
      { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_LEARNING_CHALLENGE', 'Q28_EARNINGS'] },
      { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_DESK_BASED' },
      { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_ABOUT_3_TO_4_YEARS' },
    ],
  });

  assert.equal(res.riasec.dataQualityFlags.lowExposureDimensions.length, 6);
  assert.equal(res.riasec.dataQualityFlags.uniformRatingPattern, 'ALL_HAVENT_TRIED');
  assert.equal(res.recommendations.some((r) => r.confidenceLabel === 'High'), false);
});
