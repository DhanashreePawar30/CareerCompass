import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CCA30_V2_QUESTIONS,
  CCA30_V2_VERSION,
  getPublicCca30Questions,
  type RatingValue,
} from '../data/cca30/v2/questions.js';
import { CCA30_CAREER_METADATA } from '../data/cca30/v2/careerMetadata.js';
import {
  indexResponsesByQuestionId,
  validateCca30Responses,
  validateSingleCca30Response,
  type Cca30V2ResponseItem,
} from '../services/cca30/cca30ValidationService.js';
import { scoreRiasecInterests } from '../services/cca30/cca30InterestScoring.js';
import { ALL_CLUSTER_CODES, scoreFieldClusters } from '../services/cca30/cca30FieldScoring.js';
import { scoreAptitude } from '../services/cca30/cca30AptitudeScoring.js';
import { scoreWorkPreferences } from '../services/cca30/cca30PreferenceScoring.js';
import { generateCca30Recommendations } from '../services/cca30/cca30RecommendationService.js';
import { scoreCca30Attempt } from '../services/cca30/cca30ScoringService.js';

function buildFullSyntheticResponses(overrides: Partial<Record<string, Cca30V2ResponseItem>> = {}): Cca30V2ResponseItem[] {
  const base: Record<string, Cca30V2ResponseItem> = {
    Q1: { questionId: 'Q1', format: 'single_choice', selectedOptionId: 'Q1_I' },
    Q2: { questionId: 'Q2', format: 'single_choice', selectedOptionId: 'Q2_I' },
    Q3: { questionId: 'Q3', format: 'single_choice', selectedOptionId: 'Q3_R' },
    Q4: { questionId: 'Q4', format: 'single_choice', selectedOptionId: 'Q4_I' },
    Q5: { questionId: 'Q5', format: 'single_choice', selectedOptionId: 'Q5_I' },
    Q6: { questionId: 'Q6', format: 'single_choice', selectedOptionId: 'Q6_R' },
  };

  for (let i = 7; i <= 12; i++) {
    const qId = `Q${i}`;
    base[qId] = {
      questionId: qId,
      format: 'rating_grid_6',
      ratings: {
        [`${qId}_R`]: 'LIKE_A_LOT',
        [`${qId}_I`]: 'LIKE_A_LOT',
        [`${qId}_A`]: 'ITS_OKAY',
        [`${qId}_S`]: 'NOT_FOR_ME',
        [`${qId}_E`]: 'NOT_FOR_ME',
        [`${qId}_C`]: 'ITS_OKAY',
      },
    };
  }

  base.Q13 = { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_ENG'] };
  base.Q14 = { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_ENG'] };
  base.Q15 = { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_ENG' };
  base.Q16 = { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC', 'Q16_ENG'] };
  base.Q17 = { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN_TO_ALL'] };

  // All 10 correct aptitude answers
  base.Q18 = { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_A' };
  base.Q19 = { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_C' };
  base.Q20 = { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_D' };
  base.Q21 = { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_B' };
  base.Q22 = { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_A' };
  base.Q23 = { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_C' };
  base.Q24 = { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_D' };
  base.Q25 = { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_B' };
  base.Q26 = { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_C' };
  base.Q27 = { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_B' };

  base.Q28 = { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_LEARNING_CHALLENGE', 'Q28_SECURITY'] };
  base.Q29 = { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_HANDS_ON_WORKPLACE' };
  base.Q30 = { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_ABOUT_3_TO_4_YEARS' };

  for (const [k, v] of Object.entries(overrides)) {
    if (v) base[k] = v;
  }

  return Object.values(base);
}

test('CCA30_V2 question bank has 30 questions (12/5/10/3) and strips answer keys for participants', () => {
  assert.equal(CCA30_V2_VERSION, 'CCA30_V2');
  assert.equal(CCA30_V2_QUESTIONS.length, 30);
  assert.equal(CCA30_V2_QUESTIONS.filter((q) => q.section === 'A').length, 12);
  assert.equal(CCA30_V2_QUESTIONS.filter((q) => q.section === 'B').length, 5);
  assert.equal(CCA30_V2_QUESTIONS.filter((q) => q.section === 'C').length, 10);
  assert.equal(CCA30_V2_QUESTIONS.filter((q) => q.section === 'D').length, 3);

  const pubA = getPublicCca30Questions('seed-123');
  const pubB = getPublicCca30Questions('seed-123');
  assert.deepEqual(pubA, pubB);

  for (const q of pubA) {
    assert.equal('correctOptionId' in q, false);
    for (const opt of q.options ?? []) {
      assert.equal('scoringCode' in opt, false);
    }
    for (const act of q.activities ?? []) {
      assert.equal('riasecCode' in act, false);
    }
  }

  // Shuffled Q18 still contains exact same optionIds
  const origQ18Ids = new Set((CCA30_V2_QUESTIONS.find((q) => q.questionId === 'Q18')?.options ?? []).map((o) => o.optionId));
  const shufQ18Ids = new Set((pubA.find((q) => q.questionId === 'Q18')?.options ?? []).map((o) => o.optionId));
  assert.deepEqual(shufQ18Ids, origQ18Ids);
});

test('Validation enforces select_two, exclusive Q16/Q17 options, and complete 6-activity grids', () => {
  // Duplicate in select_two rejected
  assert.equal(
    validateSingleCca30Response({
      questionId: 'Q13',
      format: 'select_two',
      selectedOptionIds: ['Q13_TEC', 'Q13_TEC'],
    }).valid,
    false
  );

  // Q28 duplicate rejected
  assert.equal(
    validateSingleCca30Response({
      questionId: 'Q28',
      format: 'select_two',
      selectedOptionIds: ['Q28_SECURITY', 'Q28_SECURITY'],
    }).valid,
    false
  );

  // Q16 exclusive cannot combine with other options
  assert.equal(
    validateSingleCca30Response({
      questionId: 'Q16',
      format: 'select_all_with_exclusive',
      selectedOptionIds: ['Q16_TEC', 'Q16_NONE_OF_THESE_YET'],
    }).valid,
    false
  );

  // Q17 exclusive cannot combine with disliked field
  assert.equal(
    validateSingleCca30Response({
      questionId: 'Q17',
      format: 'select_up_to_two_with_exclusive',
      selectedOptionIds: ['Q17_BUS', 'Q17_NONE_OPEN_TO_ALL'],
    }).valid,
    false
  );

  // Missing activity in Q7 rejected when requireCompleteGrid=true
  assert.equal(
    validateSingleCca30Response(
      {
        questionId: 'Q7',
        format: 'rating_grid_6',
        ratings: { Q7_R: 'LIKE_A_LOT' },
      },
      true
    ).valid,
    false
  );

  // Full synthetic set validates cleanly
  const full = buildFullSyntheticResponses();
  assert.equal(validateCca30Responses(full, { requireAllQuestions: true }).valid, true);
});

test('RIASEC scoring handles combined 40:60, HAVENT_TRIED exclusion, <3 ratings, ties, and data-quality flags', () => {
  const responses = buildFullSyntheticResponses();
  const res = scoreRiasecInterests(indexResponsesByQuestionId(responses));

  // I had 4 pick-ones (P_norm = 1.0) and 6 LIKE_A_LOT (R = 1.0) -> S_I = 1.0 -> 100
  assert.equal(res.dimensions.I.pickOnePoints, 4);
  assert.equal(res.dimensions.I.ratingShare, 1);
  assert.equal(res.dimensions.I.combinedScore, 1);
  assert.equal(res.dimensions.I.relativeRankingIndex, 100);
  assert.equal(res.dimensions.I.absoluteLevel, 'High');

  // R had 2 pick-ones (P_norm = 0.5) and 6 LIKE_A_LOT (R = 1.0) -> 0.4*0.5 + 0.6*1.0 = 0.8
  assert.equal(res.dimensions.R.combinedScore, 0.8);
  assert.equal(res.rankedOrder[0], 'I');
  assert.equal(res.rankedOrder[1], 'R');

  // Fewer than 3 valid ratings for A (4 HAVENT_TRIED, 2 LIKE_A_LOT) -> ratingShare null, Insufficient evidence
  const lowExpOverrides: Partial<Record<string, Cca30V2ResponseItem>> = {};
  for (let i = 7; i <= 12; i++) {
    const qId = `Q${i}`;
    lowExpOverrides[qId] = {
      questionId: qId,
      format: 'rating_grid_6',
      ratings: {
        [`${qId}_R`]: 'LIKE_A_LOT',
        [`${qId}_I`]: 'LIKE_A_LOT',
        [`${qId}_A`]: i <= 10 ? 'HAVENT_TRIED' : 'LIKE_A_LOT',
        [`${qId}_S`]: 'NOT_FOR_ME',
        [`${qId}_E`]: 'NOT_FOR_ME',
        [`${qId}_C`]: 'ITS_OKAY',
      },
    };
  }
  const lowExp = scoreRiasecInterests(indexResponsesByQuestionId(buildFullSyntheticResponses(lowExpOverrides)));
  assert.equal(lowExp.dimensions.A.validRatingCount, 2);
  assert.equal(lowExp.dimensions.A.ratingShare, null);
  assert.equal(lowExp.dimensions.A.absoluteLevel, 'Insufficient evidence');
  assert.ok(lowExp.dataQualityFlags.lowExposureDimensions.includes('A'));

  // All 36 identical ratings triggers allRatingsIdentical flag
  const identOverrides: Partial<Record<string, Cca30V2ResponseItem>> = {};
  for (let i = 7; i <= 12; i++) {
    const qId = `Q${i}`;
    const rating: RatingValue = 'HAVENT_TRIED';
    identOverrides[qId] = {
      questionId: qId,
      format: 'rating_grid_6',
      ratings: {
        [`${qId}_R`]: rating,
        [`${qId}_I`]: rating,
        [`${qId}_A`]: rating,
        [`${qId}_S`]: rating,
        [`${qId}_E`]: rating,
        [`${qId}_C`]: rating,
      },
    };
  }
  const identRes = scoreRiasecInterests(indexResponsesByQuestionId(buildFullSyntheticResponses(identOverrides)));
  assert.equal(identRes.dataQualityFlags.allRatingsIdentical, true);
  assert.equal(identRes.dataQualityFlags.moreThanHalfHaventTried, true);
  // Pick-one-only fallback still ranks I first
  assert.equal(identRes.rankedOrder[0], 'I');
});

test('Field cluster scoring covers all 11 clusters, experience, dislikes, and L options', () => {
  const res = scoreFieldClusters(
    indexResponsesByQuestionId(
      buildFullSyntheticResponses({
        Q17: { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_BUS'] },
      })
    )
  );
  assert.equal(ALL_CLUSTER_CODES.length, 11);
  assert.equal(res.clusters.ENG.fieldScore, 3.5); // Q13(1)+Q14(1)+Q15(1)+Q16(0.5)
  assert.equal(res.clusters.ENG.evidenceLabel, 'Confirmed interest');
  assert.equal(res.clusters.BUS.fieldScore, -1);
  assert.equal(res.clusters.BUS.disliked, true);

  const lowExp = scoreFieldClusters(
    indexResponsesByQuestionId(
      buildFullSyntheticResponses({
        Q16: { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_NONE_OF_THESE_YET'] },
      })
    )
  );
  assert.equal(lowExp.lowOverallExposure, true);
  assert.equal(lowExp.clusters.ENG.evidenceLabel, 'Worth exploring');
});

test('Aptitude scoring grades all 10 items and assigns provisional bands', () => {
  const full = scoreAptitude(indexResponsesByQuestionId(buildFullSyntheticResponses()));
  assert.equal(full.totalScore, 10);
  assert.equal(full.categories.Numerical.band, 'Strong');
  assert.equal(full.categories.Verbal.band, 'Strong');
  assert.equal(full.categories['Abstract and spatial'].band, 'Strong');

  const partial = scoreAptitude(
    indexResponsesByQuestionId(
      buildFullSyntheticResponses({
        Q18: { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_B' }, // wrong
        Q21: { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_A' }, // wrong
      })
    )
  );
  assert.equal(partial.categories.Numerical.score, 1);
  assert.equal(partial.categories.Numerical.band, 'Developing');
});

test('Work preferences handle Q30 UNDECIDED separately and recommendation engine excludes FIRO-B', () => {
  const responses = buildFullSyntheticResponses({
    Q30: { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_UNDECIDED' },
  });
  const prefs = scoreWorkPreferences(indexResponsesByQuestionId(responses));
  assert.equal(prefs.trainingHorizon, 'UNDECIDED');
  assert.equal(prefs.isTrainingUndecided, true);

  const scored = scoreCca30Attempt({
    responses,
    profileIntake: {
      educationStage: 'CLASS_11_12',
      streamOrMainSubjects: 'Science (PCM)',
      bestSubjects: ['Mathematics', 'Physics'],
    },
  });

  assert.equal(scored.firoBIncludedInRanking, false);
  assert.equal(scored.isValidatedPsychometricInstrument, false);
  assert.equal(scored.questionBankVersion, 'CCA30_V2');
  assert.ok(scored.recommendations.length > 0);
  assert.ok(scored.recommendations.some((r) => r.careerId === 'mechanical-engineer'));

  // Missing metadata (hospitality-manager has no workValues) -> Unavailable, never fabricated
  const hospRec = generateCca30Recommendations({
    riasec: scored.riasec,
    fieldClusters: scored.fieldClusters,
    aptitude: scored.aptitude,
    workPreferences: scored.workPreferences,
    careerCatalog: CCA30_CAREER_METADATA,
    limit: 30,
  }).find((r) => r.careerId === 'hospitality-manager');
  assert.ok(hospRec);
  assert.equal(hospRec.components.valuesMatch, 'Unavailable');

  // Longer training horizon is labeled, never silently excluded
  const shortHorizonScored = scoreCca30Attempt({
    responses: buildFullSyntheticResponses({
      Q30: { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_UP_TO_1_YEAR' },
    }),
    profileIntake: {
      educationStage: 'CLASS_11_12',
      streamOrMainSubjects: 'Science (PCM)',
      bestSubjects: ['Mathematics', 'Physics'],
    },
  });
  const mech = shortHorizonScored.recommendations.find((r) => r.careerId === 'mechanical-engineer');
  assert.ok(mech);
  assert.equal(mech.components.trainingHorizonStatus, 'Longer path than you said');
});
