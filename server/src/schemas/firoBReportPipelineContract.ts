import { z } from 'zod';
import {
  FiroBDerivedMetricsSchema,
  FiroBSixScoresSchema,
  ReleaseModeSchema,
} from './firoBContract.js';

export const FiroBContextRuleEntrySchema = z.object({
  rule_id: z.string().min(1),
  rule_layer: z.string().min(1),
  dimension: z.string().min(1),
  priority: z.number().int(),
  report_policy: z.enum([
    'CORE_DRAFT',
    'SUPPORT_DRAFT',
    'OPTIONAL_DRAFT',
    'EXPLORATORY_HOLD',
    'SYSTEM_EXCLUDE',
  ]),
  profile_label: z.string().min(1),
  behavioral_description: z.string().min(1),
  strengths: z.string(),
  areas_for_improvement: z.string(),
  evidence_class: z.string(),
  source_ids: z.string(),
  source_locator: z.string(),
  review_status: z.string().min(1),
  claim_strength: z.string(),
  source_verification_v21: z.string(),
  practitioner_signoff_v21: z.string(),
  real_participant_release_v21: z.string(),
  usage_rights: z.string(),
  is_verified_for_release: z.boolean(),
});

export type FiroBContextRuleEntry = z.infer<typeof FiroBContextRuleEntrySchema>;

export const FiroBReportContextContractSchema = z.object({
  participantRef: z.string().min(1),
  scores: FiroBSixScoresSchema,
  derivedMetrics: FiroBDerivedMetricsSchema,
  matchedRuleIds: z.array(z.string().min(1)),
  reportRuleIds: z.array(z.string().min(1)),
  matchedRules: z.array(FiroBContextRuleEntrySchema),
  rulebookVersion: z.literal('2.1.0'),
  scoringAlgorithmVersion: z.literal('firob_ts_matcher_v2.1.0'),
  dataQuality: z.object({
    totalEvaluatedRules: z.number().int().min(0),
    totalMatchedRules: z.number().int().min(0),
    selectedForReportCount: z.number().int().min(0),
    verifiedRuleCount: z.number().int().min(0),
    unverifiedRuleCount: z.number().int().min(0),
    classificationCoveragePassed: z.boolean(),
    notes: z.array(z.string().min(1)),
  }),
  interpretationLimitations: z.array(z.string().min(1)).min(1),
  releaseStatus: z.enum(['DEVELOPMENT_TEST', 'SYNTHETIC_PROTOTYPE']),
  releasePolicyStatus: z.literal('SYNTHETIC_PROTOTYPE_ONLY'),
});

export type FiroBReportContextContract = z.infer<typeof FiroBReportContextContractSchema>;

const DimensionFindingSchema = z.object({
  dimension: z.enum(['Inclusion', 'Control', 'Affection']),
  expressedScore: z.number().int().min(0).max(9),
  wantedScore: z.number().int().min(0).max(9),
  dimensionTotal: z.number().int().min(0).max(18),
  signedGap: z.number().int().min(-9).max(9),
  summary: z.string().min(1),
  citedRuleIds: z.array(z.string().min(1)),
  evidenceStatus: z.enum(['VERIFIED', 'DRAFT_UNVERIFIED', 'INSUFFICIENT_EVIDENCE']),
});

const MatchedRuleExplanationSchema = z.object({
  ruleId: z.string().min(1),
  dimension: z.string().min(1),
  ruleLayer: z.string().min(1),
  priority: z.number().int(),
  reviewStatus: z.string().min(1),
  verificationStatus: z.string(),
  sourceIds: z.string(),
  explanation: z.string().min(1),
  isVerified: z.boolean(),
});

export const FiroBSyntheticReportSchema = z.object({
  reportVersion: z.literal('1.0.0-synthetic'),
  rulebookVersion: z.literal('2.1.0'),
  scoringAlgorithmVersion: z.literal('firob_ts_matcher_v2.1.0'),
  releasePolicyStatus: z.literal('SYNTHETIC_PROTOTYPE_ONLY'),
  releaseMode: ReleaseModeSchema.extract(['DEVELOPMENT_TEST', 'SYNTHETIC_PROTOTYPE']),
  isSyntheticOnly: z.literal(true),
  generationMode: z.enum(['deterministic_template', 'ai_assisted_validated']),
  traceability: z.object({
    participantRef: z.string().min(1),
    scores: FiroBSixScoresSchema,
    derivedMetrics: FiroBDerivedMetricsSchema,
    matchedRuleIds: z.array(z.string().min(1)),
    reportRuleIds: z.array(z.string().min(1)),
  }),
  sections: z.object({
    assessmentOverview: z.object({
      title: z.string().min(1),
      summary: z.string().min(1),
      syntheticNotice: z.string().min(1),
    }),
    scoreSummary: z.object({
      scores: FiroBSixScoresSchema,
      derivedMetrics: FiroBDerivedMetricsSchema,
      summary: z.string().min(1),
    }),
    inclusionFindings: DimensionFindingSchema,
    controlFindings: DimensionFindingSchema,
    affectionFindings: DimensionFindingSchema,
    expressedVsWantedPatterns: z.object({
      totalExpressed: z.number().int().min(0).max(27),
      totalWanted: z.number().int().min(0).max(27),
      overallNeed: z.number().int().min(0).max(54),
      absoluteGapIndex: z.number().int().min(0).max(27),
      observations: z.array(z.string().min(1)),
      citedRuleIds: z.array(z.string().min(1)),
    }),
    matchedRuleExplanations: z.array(MatchedRuleExplanationSchema),
    balancedObservations: z.array(z.string().min(1)),
    reflectionQuestions: z.array(z.string().min(1)).min(1),
    practicalDevelopmentSuggestions: z.array(z.string().min(1)),
    limitationsAndDisclaimer: z.object({
      nonDiagnosticDisclaimer: z.string().min(1),
      unverifiedRulesDisclosure: z.string().min(1),
      limitations: z.array(z.string().min(1)).min(1),
    }),
  }),
  validationWarnings: z.array(z.string()),
});

export type FiroBSyntheticReport = z.infer<typeof FiroBSyntheticReportSchema>;
