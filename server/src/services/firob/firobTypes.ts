import type {
  FiroBDerivedMetrics,
  FiroBSixScores,
  ReleaseMode,
} from '../../schemas/firoBContract.js';

export const FIROB_SCORE_KEYS = ['eI', 'wI', 'eC', 'wC', 'eA', 'wA'] as const;
export type FiroBScoreKey = (typeof FIROB_SCORE_KEYS)[number];

export type FiroBReportPolicy =
  | 'CORE_DRAFT'
  | 'SUPPORT_DRAFT'
  | 'OPTIONAL_DRAFT'
  | 'EXPLORATORY_HOLD'
  | 'SYSTEM_EXCLUDE';

export const POLICY_WEIGHT: Record<FiroBReportPolicy, number> = {
  CORE_DRAFT: 4,
  SUPPORT_DRAFT: 3,
  OPTIONAL_DRAFT: 2,
  EXPLORATORY_HOLD: 0,
  SYSTEM_EXCLUDE: 0,
};

export interface FiroBRuleRecord {
  rule_id: string;
  rule_layer: string;
  dimension: string;
  condition_expression: string;
  profile_label: string;
  behavioral_description: string;
  strengths: string;
  areas_for_improvement: string;
  priority: number;
  rule_version: string;
  evidence_class: string;
  source_ids: string;
  source_locator: string;
  review_status: string;
  report_policy: FiroBReportPolicy;
  report_section: string;
  claim_strength: string;
  retrieval_mode: string;
  editorial_note: string;
  usage_rights: string;
  normalized_predicate: string;
  report_slot_v21: string;
  evidence_gate_v21: string;
  source_verification_v21: string;
  practitioner_signoff_v21: string;
  real_participant_release_v21: string;
  report_use_note_v21: string;
}

export interface FiroBRulesPackage {
  schema_version: string;
  project?: string;
  licensing?: string;
  release_policy?: {
    status: string;
    participant_release: string;
    policy: string;
    separation: string;
  };
  sources?: Array<Record<string, unknown>>;
  rules: FiroBRuleRecord[];
}

export const REPORT_CONTEXT_FIELDS = [
  'rule_id',
  'rule_layer',
  'dimension',
  'profile_label',
  'behavioral_description',
  'strengths',
  'areas_for_improvement',
  'evidence_class',
  'source_ids',
  'review_status',
  'claim_strength',
  'report_slot_v21',
  'source_locator',
  'evidence_gate_v21',
  'source_verification_v21',
] as const;

export type FiroBReportContextItem = Pick<
  FiroBRuleRecord,
  (typeof REPORT_CONTEXT_FIELDS)[number]
>;

export interface FiroBReportContextResult {
  scores: FiroBSixScores;
  score_summary: FiroBDerivedMetrics;
  matched_rule_ids: string[];
  report_rule_ids: string[];
  report_context: FiroBReportContextItem[];
  prototype: boolean;
  rulebook_version: string;
  limitations: string;
}

export interface FiroBReportContextOptions {
  prototype?: boolean;
  releaseMode?: ReleaseMode;
}

export interface FiroBRuleIntegrityReport {
  schemaVersion: string;
  totalRules: number;
  evaluableRules: number;
  governanceRules: number;
  uniqueRuleIds: number;
  operatorsUsed: string[];
  metricsReferenced: string[];
  numericThresholds: number[];
  valid: boolean;
  errors: string[];
}
