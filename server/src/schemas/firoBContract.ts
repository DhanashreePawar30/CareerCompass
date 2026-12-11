import { z } from 'zod';

/**
 * Authorized FIRO-B six-score input contract (0..9 strict integers).
 * Distinct from CareerCompass's legacy 0–100 normalized custom FIRO-B-style scores.
 */
const zeroToNineInt = z.number().int().min(0).max(9);

export const FiroBSixScoresSchema = z.object({
  eI: zeroToNineInt,
  wI: zeroToNineInt,
  eC: zeroToNineInt,
  wC: zeroToNineInt,
  eA: zeroToNineInt,
  wA: zeroToNineInt,
}).strict();

export type FiroBSixScores = z.infer<typeof FiroBSixScoresSchema>;

export const FiroBDerivedMetricsSchema = z.object({
  TI: z.number().int().min(0).max(18),
  TC: z.number().int().min(0).max(18),
  TA: z.number().int().min(0).max(18),
  TE: z.number().int().min(0).max(27),
  TW: z.number().int().min(0).max(27),
  ON: z.number().int().min(0).max(54),
  signed_gaps: z.object({
    Inclusion: z.number().int().min(-9).max(9),
    Control: z.number().int().min(-9).max(9),
    Affection: z.number().int().min(-9).max(9),
  }),
  absolute_gap_index: z.number().int().min(0).max(27),
});

export type FiroBDerivedMetrics = z.infer<typeof FiroBDerivedMetricsSchema>;

export const FiroBScoreSubmissionSchema = z.object({
  studentRef: z.string().min(1),
  assessmentSource: z.enum(['synthetic_test', 'authorized_external', 'authorized_licensed']),
  authorizationRef: z.string().optional(),
  scores: FiroBSixScoresSchema,
  consentRecorded: z.boolean(),
});

export type FiroBScoreSubmission = z.infer<typeof FiroBScoreSubmissionSchema>;

export const ReleaseModeSchema = z.enum([
  'DEVELOPMENT_TEST',
  'SYNTHETIC_PROTOTYPE',
  'PARTICIPANT_RELEASE',
]);

export type ReleaseMode = z.infer<typeof ReleaseModeSchema>;

/**
 * 10-section FIRO-B report contract matching rules.json report_contract_version 2.1.0.
 */
export const FiroBReportContractSchema = z.object({
  report_contract_version: z.literal('2.1.0'),
  release_mode: ReleaseModeSchema,
  is_synthetic: z.boolean(),
  header_and_scope: z.object({
    participant_id: z.string().min(1),
    assessment_date: z.string().min(1),
    rulebook_version: z.string().min(1),
    scope: z.string().min(1),
    purpose: z.string().min(1),
    limitations_summary: z.string().min(1),
  }),
  score_dashboard: z.object({
    scores: FiroBSixScoresSchema,
    derived_metrics: FiroBDerivedMetricsSchema,
  }),
  needs_overview: z.object({
    summary: z.string().min(1),
    matched_rule_ids: z.array(z.string()),
  }),
  dimension_interpretations: z.object({
    inclusion: z.object({ summary: z.string().min(1), matched_rule_ids: z.array(z.string()) }),
    control: z.object({ summary: z.string().min(1), matched_rule_ids: z.array(z.string()) }),
    affection: z.object({ summary: z.string().min(1), matched_rule_ids: z.array(z.string()) }),
  }),
  potential_strengths: z.array(z.object({
    statement: z.string().min(1),
    matched_rule_ids: z.array(z.string()),
  })),
  possible_tensions: z.array(z.object({
    statement: z.string().min(1),
    matched_rule_ids: z.array(z.string()),
  })),
  student_scenarios: z.array(z.object({
    context: z.string().min(1),
    reflection: z.string().min(1),
  })),
  four_week_development_plan: z.array(z.object({
    week: z.number().int().min(1).max(4),
    goal: z.string().min(1),
    suggested_activity: z.string().min(1),
    expected_learning: z.string().min(1),
    reflection: z.string().min(1),
  })).length(4),
  reflection_questions: z.array(z.string().min(1)).min(1),
  sources_and_limitations: z.object({
    sources_used: z.array(z.object({
      source_id: z.string().min(1),
      title: z.string().min(1),
      verification_status: z.string().min(1),
    })),
    authorization_status: z.string().min(1),
    limitations: z.string().min(1),
    non_diagnostic_disclaimer: z.string().min(1),
  }),
});

export type FiroBReportContract = z.infer<typeof FiroBReportContractSchema>;
