import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicSyntheticReport,
  buildValidatedFiroBReportContext,
  generateFiroBSyntheticReport,
  validateSyntheticReportAgainstContext,
} from '../services/firob/firobReportPipelineService.js';
import { FiroBReportContextContractSchema } from '../schemas/firoBReportPipelineContract.js';
import { scoreCca30Attempt } from '../services/cca30/cca30ScoringService.js';
import type { Cca30V2ResponseItem } from '../services/cca30/cca30ValidationService.js';

const SAMPLE_SCORES = { eI: 3, wI: 7, eC: 5, wC: 2, eA: 6, wA: 8 };

test('Phase 6: valid synthetic score input produces validated context and 11-section report', async () => {
  const { context, report, fallbackUsed, validationErrors } = await generateFiroBSyntheticReport({
    participantRef: 'synthetic-student-001',
    scores: SAMPLE_SCORES,
    releaseMode: 'SYNTHETIC_PROTOTYPE',
  });

  assert.equal(fallbackUsed, false);
  assert.equal(validationErrors.length, 0);
  assert.equal(FiroBReportContextContractSchema.safeParse(context).success, true);
  assert.equal(context.rulebookVersion, '2.1.0');
  assert.equal(context.scoringAlgorithmVersion, 'firob_ts_matcher_v2.1.0');
  assert.equal(context.releasePolicyStatus, 'SYNTHETIC_PROTOTYPE_ONLY');
  assert.equal(context.derivedMetrics.ON, 31);
  assert.deepEqual(context.derivedMetrics.signed_gaps, {
    Inclusion: -4,
    Control: 3,
    Affection: -2,
  });
  assert.equal(context.matchedRuleIds.length, 32);
  assert.equal(context.reportRuleIds.length, 26);

  // Verify 11 report sections and traceability
  assert.equal(report.isSyntheticOnly, true);
  assert.equal(report.generationMode, 'deterministic_template');
  assert.deepEqual(report.traceability.scores, SAMPLE_SCORES);
  assert.equal(report.sections.inclusionFindings.dimension, 'Inclusion');
  assert.equal(report.sections.controlFindings.dimension, 'Control');
  assert.equal(report.sections.affectionFindings.dimension, 'Affection');
  assert.ok(report.sections.matchedRuleExplanations.length === 26);
  assert.ok(report.sections.reflectionQuestions.length >= 1);
  assert.match(report.sections.limitationsAndDisclaimer.unverifiedRulesDisclosure, /DRAFT_REVIEW_REQUIRED/);
});

test('Phase 6: invalid score inputs are rejected before report generation', async () => {
  const invalidPayloads: unknown[] = [
    { eI: -1, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 10, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 3.5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: 3, wI: 5, eC: 5, wC: 5, eA: 5 },
    { eI: null, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: '3', wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
    { eI: true, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
  ];

  for (const scores of invalidPayloads) {
    await assert.rejects(() =>
      generateFiroBSyntheticReport({
        participantRef: 'synthetic-invalid-test',
        scores,
        releaseMode: 'SYNTHETIC_PROTOTYPE',
      })
    );
  }
});

test('Phase 6: unverified rules are flagged as non-verified and missing dimension evidence is handled safely', () => {
  const context = buildValidatedFiroBReportContext({
    participantRef: 'synthetic-student-002',
    scores: SAMPLE_SCORES,
    releaseMode: 'SYNTHETIC_PROTOTYPE',
  });

  assert.equal(context.dataQuality.verifiedRuleCount, 0);
  assert.equal(context.dataQuality.unverifiedRuleCount, context.matchedRules.length);
  assert.ok(context.matchedRules.every((r) => r.is_verified_for_release === false));

  // Simulate missing dimension rules in context -> INSUFFICIENT_EVIDENCE rather than fabricating findings
  const contextWithoutAffection = {
    ...context,
    matchedRules: context.matchedRules.filter((r) => r.dimension !== 'Affection'),
  };
  const report = buildDeterministicSyntheticReport(contextWithoutAffection);
  assert.equal(report.sections.affectionFindings.evidenceStatus, 'INSUFFICIENT_EVIDENCE');
  assert.equal(report.sections.affectionFindings.citedRuleIds.length, 0);
  assert.match(report.sections.affectionFindings.summary, /Insufficient matched rule evidence/);
});

test('Phase 6: AI validator rejects schema errors, unsupported rule IDs, score tampering, and invented/clinical claims', async () => {
  const context = buildValidatedFiroBReportContext({
    participantRef: 'synthetic-student-003',
    scores: SAMPLE_SCORES,
    releaseMode: 'SYNTHETIC_PROTOTYPE',
  });
  const baseReport = buildDeterministicSyntheticReport(context);

  // 1. Invalid schema
  const badSchema = validateSyntheticReportAgainstContext({ invalid: true }, context);
  assert.equal(badSchema.valid, false);

  // 2. Unsupported rule ID
  const withFakeRule = structuredClone(baseReport);
  withFakeRule.sections.inclusionFindings.citedRuleIds.push('INVENTED-RULE-999');
  const fakeRuleCheck = validateSyntheticReportAgainstContext(withFakeRule, context);
  assert.equal(fakeRuleCheck.valid, false);
  assert.ok(fakeRuleCheck.errors.some((e) => e.includes('INVENTED-RULE-999')));

  // 3. Score tampering
  const tamperedScores = structuredClone(baseReport);
  tamperedScores.sections.scoreSummary.scores.eI = 9;
  const tamperCheck = validateSyntheticReportAgainstContext(tamperedScores, context);
  assert.equal(tamperCheck.valid, false);
  assert.ok(tamperCheck.errors.some((e) => e.includes('scoreSummary.scores')));

  // 4. Invented clinical/career-success claim
  const clinicalClaim = structuredClone(baseReport);
  clinicalClaim.sections.balancedObservations.push('This profile diagnoses a social disorder and predicts career success.');
  const claimCheck = validateSyntheticReportAgainstContext(clinicalClaim, context);
  assert.equal(claimCheck.valid, false);

  // 5. Pipeline falls back to deterministic template when AI provider outputs invalid report
  const fallbackResult = await generateFiroBSyntheticReport(
    {
      participantRef: 'synthetic-student-003',
      scores: SAMPLE_SCORES,
      releaseMode: 'SYNTHETIC_PROTOTYPE',
    },
    {
      narrativeProvider: () => withFakeRule,
    }
  );
  assert.equal(fallbackResult.fallbackUsed, true);
  assert.equal(fallbackResult.report.generationMode, 'deterministic_template');
  assert.ok(fallbackResult.validationErrors.some((e) => e.includes('INVENTED-RULE-999')));
});

test('Phase 6: release guard blocks PARTICIPANT_RELEASE even if approval gates are supplied', async () => {
  await assert.rejects(
    () =>
      generateFiroBSyntheticReport({
        participantRef: 'real-student-blocked',
        scores: SAMPLE_SCORES,
        releaseMode: 'PARTICIPANT_RELEASE',
      }),
    /blocked/i
  );

  await assert.rejects(
    () =>
      generateFiroBSyntheticReport({
        participantRef: 'real-student-blocked',
        scores: SAMPLE_SCORES,
        releaseMode: 'PARTICIPANT_RELEASE',
        approvalGates: {
          instrumentAuthorization: true,
          practitionerReview: true,
          evidenceVerification: true,
          privacyApproval: true,
          reportQa: true,
        },
      }),
    /blocked/i
  );
});

test('Phase 6: FIRO-B synthetic report pipeline remains strictly separate from CCA30 recommendations', () => {
  const responses: Cca30V2ResponseItem[] = [
    { questionId: 'Q1', format: 'single_choice', selectedOptionId: 'Q1_I' },
    { questionId: 'Q2', format: 'single_choice', selectedOptionId: 'Q2_I' },
    { questionId: 'Q3', format: 'single_choice', selectedOptionId: 'Q3_R' },
    { questionId: 'Q4', format: 'single_choice', selectedOptionId: 'Q4_I' },
    { questionId: 'Q5', format: 'single_choice', selectedOptionId: 'Q5_I' },
    { questionId: 'Q6', format: 'single_choice', selectedOptionId: 'Q6_R' },
    ...(['Q7', 'Q8', 'Q9', 'Q10', 'Q11', 'Q12'] as const).map((questionId) => ({
      questionId,
      format: 'rating_grid_6' as const,
      ratings: { R: 'ITS_OKAY', I: 'LIKE_A_LOT', A: 'NOT_FOR_ME', S: 'ITS_OKAY', E: 'ITS_OKAY', C: 'LIKE_A_LOT' } as const,
    })),
    { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_SCI'] },
    { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_ENG'] },
    { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_TEC' },
    { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC'] },
    { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN'] },
    { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_B' },
    { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_C' },
    { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_C' },
    { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_B' },
    { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_C' },
    { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_C' },
    { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_B' },
    { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_B' },
    { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_B' },
    { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_C' },
    { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_CREATIVITY_PROBLEM_SOLVING', 'Q28_INDEPENDENCE_AUTONOMY'] },
    { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_DESK_DIGITAL' },
    { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_3_4_YRS' },
  ];

  const scoring = scoreCca30Attempt({
    responses,
    profileIntake: {
      educationStage: 'UNDERGRADUATE',
      streamOrMainSubjects: 'Computer Science',
      bestSubjects: ['Mathematics', 'Computer Science'],
    },
  });

  assert.equal(scoring.firoBIncludedInRanking, false);
  assert.ok(scoring.recommendations.length > 0);
});
