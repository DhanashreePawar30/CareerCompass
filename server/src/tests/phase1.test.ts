import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FiroBSixScoresSchema,
  FiroBReportContractSchema,
} from '../schemas/firoBContract.js';
import {
  CCA30_SECTION_COUNTS,
  CustomQuestionDefinitionSchema,
  CustomResponseEntrySchema,
  toPublicQuestion,
  validateAttemptResponses,
  type CustomQuestionDefinition,
} from '../schemas/customAssessmentContract.js';
import { CareerClusterIdSchema } from '../schemas/careerGuidanceContract.js';
import {
  evaluateFiroBReleasePolicy,
  assertFiroBReleaseAllowed,
  DEFAULT_APPROVAL_GATES,
} from '../services/firob/releasePolicyService.js';
import { requireFiroBReleasePolicy, type RequestWithFiroBPolicy } from '../middleware/firobReleaseGuard.js';

// ── FIRO-B 0..9 Validation Tests ───────────────────────────────────────────

test('FiroBSixScoresSchema accepts valid integer scores 0..9', () => {
  const valid = { eI: 0, wI: 9, eC: 5, wC: 2, eA: 6, wA: 8 };
  assert.equal(FiroBSixScoresSchema.safeParse(valid).success, true);
});

test('FiroBSixScoresSchema rejects invalid types, missing keys, and out-of-range values', () => {
  const invalidPayloads: unknown[] = [
    { eI: 1, wI: 2, eC: 3, wC: 4, eA: 5 }, // missing wA
    { eI: null, wI: 2, eC: 3, wC: 4, eA: 5, wA: 6 }, // null
    { eI: '3', wI: 2, eC: 3, wC: 4, eA: 5, wA: 6 }, // string
    { eI: 2.5, wI: 2, eC: 3, wC: 4, eA: 5, wA: 6 }, // decimal
    { eI: true, wI: 2, eC: 3, wC: 4, eA: 5, wA: 6 }, // boolean
    { eI: -1, wI: 2, eC: 3, wC: 4, eA: 5, wA: 6 }, // < 0
    { eI: 10, wI: 2, eC: 3, wC: 4, eA: 5, wA: 6 }, // > 9
  ];

  for (const payload of invalidPayloads) {
    assert.equal(FiroBSixScoresSchema.safeParse(payload).success, false);
  }
});

// ── FIRO-B Release Policy & Middleware Tests ───────────────────────────────

test('evaluateFiroBReleasePolicy allows SYNTHETIC_PROTOTYPE mode', () => {
  const proto = evaluateFiroBReleasePolicy('SYNTHETIC_PROTOTYPE');
  assert.equal(proto.allowed, true);
  assert.equal(proto.effectiveMode, 'SYNTHETIC_PROTOTYPE');
  assert.equal(proto.isSyntheticOnly, true);
});

test('evaluateFiroBReleasePolicy blocks PARTICIPANT_RELEASE when all gates are false', () => {
  const decision = evaluateFiroBReleasePolicy('PARTICIPANT_RELEASE', DEFAULT_APPROVAL_GATES);
  assert.equal(decision.allowed, false);
  assert.equal(decision.effectiveMode, 'SYNTHETIC_PROTOTYPE');
  assert.equal(decision.isSyntheticOnly, true);
  assert.equal(decision.blockedReasons.length, 5);
});

test('evaluateFiroBReleasePolicy blocks PARTICIPANT_RELEASE when one gate is missing', () => {
  const decision = evaluateFiroBReleasePolicy('PARTICIPANT_RELEASE', {
    instrumentAuthorization: true,
    practitionerReview: true,
    evidenceVerification: true,
    privacyApproval: true,
    reportQa: false,
  });
  assert.equal(decision.allowed, false);
  assert.equal(decision.blockedReasons.length, 1);
  assert.match(decision.blockedReasons[0], /Report QA/);
});

test('evaluateFiroBReleasePolicy allows PARTICIPANT_RELEASE only when all 5 gates are true', () => {
  const approved = evaluateFiroBReleasePolicy('PARTICIPANT_RELEASE', {
    instrumentAuthorization: true,
    practitionerReview: true,
    evidenceVerification: true,
    privacyApproval: true,
    reportQa: true,
  });
  assert.equal(approved.allowed, true);
  assert.equal(approved.effectiveMode, 'PARTICIPANT_RELEASE');
  assert.equal(approved.isSyntheticOnly, false);
  assert.equal(approved.blockedReasons.length, 0);
});

test('evaluateFiroBReleasePolicy fails closed on missing or malformed config', () => {
  const malformedGates = evaluateFiroBReleasePolicy('PARTICIPANT_RELEASE', {
    instrumentAuthorization: 'true',
    practitionerReview: 1,
  });
  assert.equal(malformedGates.allowed, false);
  assert.equal(malformedGates.isSyntheticOnly, true);
  assert.ok(malformedGates.blockedReasons.some((r) => r.includes('Malformed')));

  const nullGates = evaluateFiroBReleasePolicy('PARTICIPANT_RELEASE', null);
  assert.equal(nullGates.allowed, false);
  assert.equal(nullGates.blockedReasons.length, 6);

  const invalidMode = evaluateFiroBReleasePolicy('UNRESTRICTED_MODE');
  assert.equal(invalidMode.allowed, false);
  assert.equal(invalidMode.effectiveMode, 'SYNTHETIC_PROTOTYPE');
  assert.throws(() => assertFiroBReleaseAllowed('PARTICIPANT_RELEASE', DEFAULT_APPROVAL_GATES));
});

test('requireFiroBReleasePolicy middleware blocks PARTICIPANT_RELEASE with HTTP 403', () => {
  const middleware = requireFiroBReleasePolicy();
  let statusCode = 200;
  let jsonBody: unknown = null;
  let nextCalled = false;

  const req = { body: { releaseMode: 'PARTICIPANT_RELEASE' }, query: {} } as RequestWithFiroBPolicy;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      jsonBody = body;
      return this;
    },
  } as unknown as Parameters<typeof middleware>[1];

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 403);
  assert.equal((jsonBody as { code: string }).code, 'FIRO_B_PARTICIPANT_RELEASE_BLOCKED');
});

// ── FIRO-B 10-Section Report Contract Test ─────────────────────────────────

test('FiroBReportContractSchema validates 10-section prototype report contract', () => {
  const sampleReport = {
    report_contract_version: '2.1.0',
    release_mode: 'SYNTHETIC_PROTOTYPE',
    is_synthetic: true,
    header_and_scope: {
      participant_id: 'SYN-001',
      assessment_date: '2026-12-11',
      rulebook_version: '2.1.0',
      scope: 'Synthetic prototype interpersonal reflection',
      purpose: 'Educational demonstration only',
      limitations_summary: 'Not an official FIRO-B report or diagnosis',
    },
    score_dashboard: {
      scores: { eI: 3, wI: 7, eC: 5, wC: 2, eA: 6, wA: 8 },
      derived_metrics: {
        TI: 10, TC: 7, TA: 14, TE: 14, TW: 17, ON: 31,
        signed_gaps: { Inclusion: -4, Control: 3, Affection: -2 },
        absolute_gap_index: 9,
      },
    },
    needs_overview: { summary: 'Balanced moderate overall need.', matched_rule_ids: ['ON-MOD'] },
    dimension_interpretations: {
      inclusion: { summary: 'Inclusion pattern.', matched_rule_ids: ['IE-MOD'] },
      control: { summary: 'Control pattern.', matched_rule_ids: ['CE-MOD'] },
      affection: { summary: 'Affection pattern.', matched_rule_ids: ['AE-MOD'] },
    },
    potential_strengths: [{ statement: 'May adapt well across team sizes.', matched_rule_ids: ['STR-01'] }],
    possible_tensions: [{ statement: 'Could experience tension when expectations are unclear.', matched_rule_ids: ['FRI-01'] }],
    student_scenarios: [{ context: 'Group project', reflection: 'Consider clarifying roles early.' }],
    four_week_development_plan: [
      { week: 1, goal: 'Observe', suggested_activity: 'Note group roles', expected_learning: 'Awareness', reflection: 'What worked?' },
      { week: 2, goal: 'Practice', suggested_activity: 'Initiate one check-in', expected_learning: 'Comfort', reflection: 'How did it feel?' },
      { week: 3, goal: 'Balance', suggested_activity: 'Share feedback', expected_learning: 'Clarity', reflection: 'What changed?' },
      { week: 4, goal: 'Review', suggested_activity: 'Summarize learnings', expected_learning: 'Continuity', reflection: 'Next step?' },
    ],
    reflection_questions: ['How do you prefer to clarify expectations in team projects?'],
    sources_and_limitations: {
      sources_used: [{ source_id: 'SRC-003', title: 'Internal Rulebook Draft', verification_status: 'UNVERIFIED' }],
      authorization_status: 'SYNTHETIC_PROTOTYPE_ONLY',
      limitations: 'Draft interpretation only.',
      non_diagnostic_disclaimer: 'This report is not a psychological diagnosis.',
    },
  };

  assert.equal(FiroBReportContractSchema.safeParse(sampleReport).success, true);
});

// ── CCA30 Contract & Response Validation Tests ─────────────────────────────

test('CCA30_SECTION_COUNTS matches CCA30.md 11/11/8 split', () => {
  assert.equal(CCA30_SECTION_COUNTS.career_interest, 11);
  assert.equal(CCA30_SECTION_COUNTS.aptitude, 11);
  assert.equal(CCA30_SECTION_COUNTS.work_preference, 8);
  assert.equal(CCA30_SECTION_COUNTS.total, 30);
});

test('CCA30 response schemas enforce single_choice, select_two, most_least, aptitude_mcq, and bipolar_4 rules', () => {
  // Single choice
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q1',
      responseType: 'single_choice',
      selectedOptionId: 'A',
    }).success,
    true
  );
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q1',
      responseType: 'single_choice',
      selectedOptionIds: ['A', 'B'],
    }).success,
    false
  );

  // Select TWO: requires exactly 2 distinct options
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q6',
      responseType: 'select_two',
      selectedOptionIds: ['A', 'C'],
    }).success,
    true
  );
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q6',
      responseType: 'select_two',
      selectedOptionIds: ['A'],
    }).success,
    false
  );
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q6',
      responseType: 'select_two',
      selectedOptionIds: ['A', 'A'],
    }).success,
    false
  );

  // MOST / LEAST: cannot be the same
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q3',
      responseType: 'most_least',
      mostOptionId: 'A',
      leastOptionId: 'D',
    }).success,
    true
  );
  assert.equal(
    CustomResponseEntrySchema.safeParse({
      questionId: 'Q3',
      responseType: 'most_least',
      mostOptionId: 'B',
      leastOptionId: 'B',
    }).success,
    false
  );

  // Bipolar 1..4
  for (const validVal of [1, 2, 3, 4]) {
    assert.equal(
      CustomResponseEntrySchema.safeParse({
        questionId: 'Q23',
        responseType: 'bipolar_4',
        bipolarValue: validVal,
      }).success,
      true
    );
  }
  for (const invalidVal of [0, 5, 2.5, '1']) {
    assert.equal(
      CustomResponseEntrySchema.safeParse({
        questionId: 'Q23',
        responseType: 'bipolar_4',
        bipolarValue: invalidVal,
      }).success,
      false
    );
  }
});

test('CustomQuestionDefinitionSchema validates aptitude answer keys and toPublicQuestion strips correctOptionId', () => {
  const validApt = CustomQuestionDefinitionSchema.safeParse({
    questionId: 'Q12',
    orderIndex: 12,
    dimension: 'aptitude',
    questionText: 'Sample math item',
    responseType: 'aptitude_mcq',
    options: [
      { id: 'A', text: '1400' },
      { id: 'B', text: '1440' },
      { id: 'C', text: '1460' },
      { id: 'D', text: '1500' },
    ],
    correctOptionId: 'B',
    assessmentVersion: 'cca30-v1',
  });
  assert.equal(validApt.success, true);

  if (validApt.success) {
    const publicQ = toPublicQuestion(validApt.data);
    assert.equal('correctOptionId' in publicQ, false);
  }

  // Invalid correctOptionId not in options
  const invalidKey = CustomQuestionDefinitionSchema.safeParse({
    questionId: 'Q12',
    orderIndex: 12,
    dimension: 'aptitude',
    questionText: 'Sample math item',
    responseType: 'aptitude_mcq',
    options: [
      { id: 'A', text: '1400' },
      { id: 'B', text: '1440' },
      { id: 'C', text: '1460' },
      { id: 'D', text: '1500' },
    ],
    correctOptionId: 'Z',
    assessmentVersion: 'cca30-v1',
  });
  assert.equal(invalidKey.success, false);
});

test('validateAttemptResponses detects unknown question IDs, format mismatches, and missing responses', () => {
  const sampleQuestions: CustomQuestionDefinition[] = [
    {
      questionId: 'Q1',
      orderIndex: 1,
      dimension: 'career_interest',
      questionText: 'Q1 text',
      responseType: 'single_choice',
      options: [{ id: 'A', text: 'Opt A' }, { id: 'B', text: 'Opt B' }],
      reverseScored: false,
      weight: 1,
      assessmentVersion: 'cca30-v1',
      isActive: true,
    },
    {
      questionId: 'Q6',
      orderIndex: 6,
      dimension: 'career_interest',
      questionText: 'Q6 text',
      responseType: 'select_two',
      options: [{ id: 'A', text: 'A' }, { id: 'B', text: 'B' }, { id: 'C', text: 'C' }],
      reverseScored: false,
      weight: 1,
      assessmentVersion: 'cca30-v1',
      isActive: true,
    },
  ];

  // Missing Q6 when requireComplete=true
  const incomplete = validateAttemptResponses(sampleQuestions, [
    { questionId: 'Q1', responseType: 'single_choice', selectedOptionId: 'A' },
  ]);
  assert.equal(incomplete.valid, false);
  assert.ok(incomplete.errors.some((e) => e.includes('Missing required response for question Q6')));

  // Unknown question + format mismatch
  const bad = validateAttemptResponses(sampleQuestions, [
    { questionId: 'Q1', responseType: 'aptitude_mcq', selectedOptionId: 'A' },
    { questionId: 'Q999', responseType: 'single_choice', selectedOptionId: 'A' },
  ]);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some((e) => e.includes('format mismatch')));
  assert.ok(bad.errors.some((e) => e.includes('Unknown questionId: Q999')));
});

test('CareerDatabase cluster IDs match CareerClusterIdSchema and cover all 5 clusters', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dbPath = path.resolve(here, '../../../CareerCompass/src/data/careerDatabase.ts');
  const source = fs.readFileSync(dbPath, 'utf8');
  const clusterIds = [...source.matchAll(/clusterId:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.equal(clusterIds.length, 5);
  for (const id of clusterIds) {
    assert.equal(CareerClusterIdSchema.safeParse(id).success, true, `Invalid clusterId: ${id}`);
  }
  assert.equal(new Set(clusterIds).size, 5);
});
