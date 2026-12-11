import {
  FiroBContextRuleEntry,
  FiroBReportContextContract,
  FiroBReportContextContractSchema,
  FiroBSyntheticReport,
  FiroBSyntheticReportSchema,
} from '../../schemas/firoBReportPipelineContract.js';
import { ReleaseMode } from '../../schemas/firoBContract.js';
import { validateFiroBScores } from './firobValidationService.js';
import { calculateFiroBDerivedMetrics } from './firobMetricsService.js';
import { loadFiroBRules } from './firobRuleLoader.js';
import {
  assertClassificationCoverage,
  buildFiroBReportContext,
  matchAllRules,
} from './firobRuleMatcher.js';
import { FiroBRuleRecord } from './firobTypes.js';
import {
  ApprovalGateStatus,
  assertFiroBReleaseAllowed,
  DEFAULT_APPROVAL_GATES,
} from './releasePolicyService.js';

export interface FiroBPipelineRequest {
  participantRef: string;
  scores: unknown;
  releaseMode?: ReleaseMode | unknown;
  approvalGates?: ApprovalGateStatus | unknown;
}

export type SyntheticNarrativeProvider = (
  context: FiroBReportContextContract
) => Promise<FiroBSyntheticReport> | FiroBSyntheticReport;

export interface FiroBReportGenerationOptions {
  narrativeProvider?: SyntheticNarrativeProvider;
  strictAiValidation?: boolean;
}

const PROHIBITED_CLINICAL_OR_CAREER_CLAIM_PATTERNS: RegExp[] = [
  /\bdiagnos(e|is|tic|ed)\b/i,
  /\bclinical(ly)?\s+(disorder|pathology|proven|diagnosis)\b/i,
  /\bmental\s+(disorder|illness)\b/i,
  /\bpredicts?\s+career\s+success\b/i,
  /\bguarantees?\s+career\b/i,
  /\bdetermines?\s+your\s+career\b/i,
  /\bpractitioner[- ]approved\b/i,
];

function isRuleVerifiedForRelease(rule: FiroBRuleRecord): boolean {
  return (
    rule.review_status === 'APPROVED' &&
    rule.practitioner_signoff_v21 === 'APPROVED' &&
    rule.source_verification_v21 === 'VERIFIED' &&
    rule.real_participant_release_v21 === 'ALLOWED' &&
    rule.usage_rights === 'CLEARED'
  );
}

function toContextRuleEntry(rule: FiroBRuleRecord): FiroBContextRuleEntry {
  return {
    rule_id: rule.rule_id,
    rule_layer: rule.rule_layer,
    dimension: rule.dimension,
    priority: rule.priority,
    report_policy: rule.report_policy,
    profile_label: rule.profile_label,
    behavioral_description: rule.behavioral_description,
    strengths: rule.strengths,
    areas_for_improvement: rule.areas_for_improvement,
    evidence_class: rule.evidence_class,
    source_ids: rule.source_ids,
    source_locator: rule.source_locator,
    review_status: rule.review_status,
    claim_strength: rule.claim_strength,
    source_verification_v21: rule.source_verification_v21,
    practitioner_signoff_v21: rule.practitioner_signoff_v21,
    real_participant_release_v21: rule.real_participant_release_v21,
    usage_rights: rule.usage_rights,
    is_verified_for_release: isRuleVerifiedForRelease(rule),
  };
}

/**
 * Step 1–5 of the synthetic pipeline:
 * Enforces release policy, validates 0..9 integer scores, calculates derived metrics,
 * runs deterministic rule matching, and validates the full report-context contract.
 */
export function buildValidatedFiroBReportContext(
  request: FiroBPipelineRequest
): FiroBReportContextContract {
  const participantRef =
    typeof request.participantRef === 'string' && request.participantRef.trim().length > 0
      ? request.participantRef.trim()
      : '';
  if (!participantRef) {
    throw new Error('participantRef is required');
  }

  const requestedMode = request.releaseMode ?? 'SYNTHETIC_PROTOTYPE';
  const decision = assertFiroBReleaseAllowed(
    requestedMode,
    request.approvalGates ?? DEFAULT_APPROVAL_GATES
  );

  if (decision.effectiveMode === 'PARTICIPANT_RELEASE') {
    const err = new Error('Participant release is blocked in synthetic-only pipeline.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  const scores = validateFiroBScores(request.scores);
  const derivedMetrics = calculateFiroBDerivedMetrics(scores);
  const rules = loadFiroBRules();
  const matched = matchAllRules(scores, rules);
  assertClassificationCoverage(matched);

  const matcherContext = buildFiroBReportContext(scores, rules, {
    prototype: true,
    releaseMode: decision.effectiveMode,
  });

  const selectedSet = new Set(matcherContext.report_rule_ids);
  const selectedRules = matched.filter((r) => selectedSet.has(r.rule_id));
  const matchedEntries = selectedRules.map(toContextRuleEntry);
  const verifiedCount = matchedEntries.filter((r) => r.is_verified_for_release).length;
  const unverifiedCount = matchedEntries.length - verifiedCount;

  const dataQualityNotes: string[] = [
    'Deterministic rule matching executed on strict 0..9 integer scores.',
  ];
  if (unverifiedCount > 0) {
    dataQualityNotes.push(
      `${unverifiedCount} of ${matchedEntries.length} selected rules are marked DRAFT_REVIEW_REQUIRED/UNVERIFIED/BLOCKED and must be framed as tentative prototype observations only.`
    );
  }

  return FiroBReportContextContractSchema.parse({
    participantRef,
    scores,
    derivedMetrics,
    matchedRuleIds: matcherContext.matched_rule_ids,
    reportRuleIds: matcherContext.report_rule_ids,
    matchedRules: matchedEntries,
    rulebookVersion: '2.1.0',
    scoringAlgorithmVersion: 'firob_ts_matcher_v2.1.0',
    dataQuality: {
      totalEvaluatedRules: rules.filter((r) => r.rule_layer !== 'GOVERNANCE').length,
      totalMatchedRules: matcherContext.matched_rule_ids.length,
      selectedForReportCount: matchedEntries.length,
      verifiedRuleCount: verifiedCount,
      unverifiedRuleCount: unverifiedCount,
      classificationCoveragePassed: true,
      notes: dataQualityNotes,
    },
    interpretationLimitations: [
      matcherContext.limitations,
      'This synthetic prototype output is not a psychological diagnosis, personality label, or career-success prediction.',
      'FIRO-B interpersonal tendencies are kept separate from CCA30 career recommendations and career archetypes.',
    ],
    releaseStatus: decision.effectiveMode,
    releasePolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY',
  });
}

function buildDimensionFinding(
  dimension: 'Inclusion' | 'Control' | 'Affection',
  expressedScore: number,
  wantedScore: number,
  dimensionTotal: number,
  signedGap: number,
  context: FiroBReportContextContract
) {
  const dimRules = context.matchedRules.filter((r) => r.dimension === dimension);
  const citedRuleIds = dimRules.map((r) => r.rule_id);
  const hasAny = dimRules.length > 0;
  const allVerified = hasAny && dimRules.every((r) => r.is_verified_for_release);
  const evidenceStatus = !hasAny
    ? ('INSUFFICIENT_EVIDENCE' as const)
    : allVerified
    ? ('VERIFIED' as const)
    : ('DRAFT_UNVERIFIED' as const);

  const gapDirection =
    signedGap > 0
      ? `Expressed exceeds Wanted by ${signedGap}`
      : signedGap < 0
      ? `Wanted exceeds Expressed by ${Math.abs(signedGap)}`
      : 'Expressed and Wanted are balanced (gap 0)';

  const summary = hasAny
    ? `${dimension}: Expressed ${expressedScore}/9, Wanted ${wantedScore}/9 (Total ${dimensionTotal}/18; ${gapDirection}). Draft prototype rules (${citedRuleIds.join(', ')}) suggest tentative interpersonal tendencies pending expert review.`
    : `${dimension}: Expressed ${expressedScore}/9, Wanted ${wantedScore}/9 (Total ${dimensionTotal}/18; ${gapDirection}). Insufficient matched rule evidence for further elaboration.`;

  return {
    dimension,
    expressedScore,
    wantedScore,
    dimensionTotal,
    signedGap,
    summary,
    citedRuleIds,
    evidenceStatus,
  };
}

/**
 * Deterministic template generator used by default for unverified/draft rules.
 */
export function buildDeterministicSyntheticReport(
  context: FiroBReportContextContract
): FiroBSyntheticReport {
  const { scores, derivedMetrics, matchedRules } = context;

  const inclusionFindings = buildDimensionFinding(
    'Inclusion',
    scores.eI,
    scores.wI,
    derivedMetrics.TI,
    derivedMetrics.signed_gaps.Inclusion,
    context
  );
  const controlFindings = buildDimensionFinding(
    'Control',
    scores.eC,
    scores.wC,
    derivedMetrics.TC,
    derivedMetrics.signed_gaps.Control,
    context
  );
  const affectionFindings = buildDimensionFinding(
    'Affection',
    scores.eA,
    scores.wA,
    derivedMetrics.TA,
    derivedMetrics.signed_gaps.Affection,
    context
  );

  const overallRules = matchedRules.filter(
    (r) => r.dimension === 'Overall' || r.dimension === 'Cross-cutting' || r.dimension === 'All'
  );

  const matchedRuleExplanations = matchedRules.map((r) => ({
    ruleId: r.rule_id,
    dimension: r.dimension,
    ruleLayer: r.rule_layer,
    priority: r.priority,
    reviewStatus: r.review_status,
    verificationStatus: r.source_verification_v21,
    sourceIds: r.source_ids,
    explanation: r.is_verified_for_release
      ? `${r.profile_label}: ${r.behavioral_description}`
      : `[Draft/Unverified Prototype Rule — ${r.review_status}] ${r.profile_label}: ${r.behavioral_description}`,
    isVerified: r.is_verified_for_release,
  }));

  const balancedObservations = matchedRules
    .slice(0, 6)
    .map(
      (r) =>
        `[${r.rule_id} | ${r.review_status}] Potential strength: ${r.strengths} | Consideration: ${r.areas_for_improvement}`
    );

  const reflectionQuestions = [
    `Where in your recent group or team experiences did your Expressed Inclusion (${scores.eI}/9) and Wanted Inclusion (${scores.wI}/9) feel most comfortable or strained?`,
    `When taking or sharing responsibility (Expressed Control ${scores.eC}/9 vs Wanted Control ${scores.wC}/9), what kinds of structure help you collaborate best?`,
    `In close working relationships (Expressed Affection ${scores.eA}/9 vs Wanted Affection ${scores.wA}/9), what communication boundaries feel most natural to you?`,
  ];

  const practicalDevelopmentSuggestions = [
    'Use these tentative observations as conversation prompts rather than fixed labels when reflecting on team roles.',
    'Notice situations where Expressed and Wanted preferences differ, and practice stating expectations explicitly.',
  ];

  return FiroBSyntheticReportSchema.parse({
    reportVersion: '1.0.0-synthetic',
    rulebookVersion: context.rulebookVersion,
    scoringAlgorithmVersion: context.scoringAlgorithmVersion,
    releasePolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY',
    releaseMode: context.releaseStatus,
    isSyntheticOnly: true,
    generationMode: 'deterministic_template',
    traceability: {
      participantRef: context.participantRef,
      scores: context.scores,
      derivedMetrics: context.derivedMetrics,
      matchedRuleIds: context.matchedRuleIds,
      reportRuleIds: context.reportRuleIds,
    },
    sections: {
      assessmentOverview: {
        title: 'FIRO-B Synthetic Prototype Interpersonal Overview',
        summary: `Deterministic rule-matching summary across ${context.dataQuality.totalMatchedRules} matched rules (${context.dataQuality.selectedForReportCount} prioritized for prototype inspection) using rulebook v${context.rulebookVersion}.`,
        syntheticNotice:
          'SYNTHETIC PROTOTYPE ONLY: Generated solely for internal verification and review. Not authorized for real student release.',
      },
      scoreSummary: {
        scores: context.scores,
        derivedMetrics: context.derivedMetrics,
        summary: `Total Inclusion (TI)=${derivedMetrics.TI}, Total Control (TC)=${derivedMetrics.TC}, Total Affection (TA)=${derivedMetrics.TA}, Total Expressed (TE)=${derivedMetrics.TE}, Total Wanted (TW)=${derivedMetrics.TW}, Overall Need (ON)=${derivedMetrics.ON}, Absolute Gap Index=${derivedMetrics.absolute_gap_index}.`,
      },
      inclusionFindings,
      controlFindings,
      affectionFindings,
      expressedVsWantedPatterns: {
        totalExpressed: derivedMetrics.TE,
        totalWanted: derivedMetrics.TW,
        overallNeed: derivedMetrics.ON,
        absoluteGapIndex: derivedMetrics.absolute_gap_index,
        observations: [
          `Total Expressed (${derivedMetrics.TE}/27) vs Total Wanted (${derivedMetrics.TW}/27) yields Overall Need ${derivedMetrics.ON}/54.`,
          `Signed gaps — Inclusion: ${derivedMetrics.signed_gaps.Inclusion}, Control: ${derivedMetrics.signed_gaps.Control}, Affection: ${derivedMetrics.signed_gaps.Affection}.`,
        ],
        citedRuleIds: overallRules.map((r) => r.rule_id),
      },
      matchedRuleExplanations,
      balancedObservations,
      reflectionQuestions,
      practicalDevelopmentSuggestions,
      limitationsAndDisclaimer: {
        nonDiagnosticDisclaimer:
          'Non-diagnostic prototype reflection only. Does not diagnose any condition, assign a clinical or personality label, or predict career success.',
        unverifiedRulesDisclosure: `${context.dataQuality.unverifiedRuleCount} of ${context.dataQuality.selectedForReportCount} selected rules are marked DRAFT_REVIEW_REQUIRED / UNVERIFIED / BLOCKED and are not presented as expert-approved findings.`,
        limitations: context.interpretationLimitations,
      },
    },
    validationWarnings: context.dataQuality.notes,
  });
}

/**
 * Validates any generated report (deterministic or AI-assisted) against the
 * deterministic report-context contract to block score tampering, unsupported rule IDs,
 * invented findings, or prohibited claims.
 */
export function validateSyntheticReportAgainstContext(
  candidateReport: unknown,
  context: FiroBReportContextContract
): { valid: boolean; errors: string[]; report?: FiroBSyntheticReport } {
  const errors: string[] = [];
  const parsed = FiroBSyntheticReportSchema.safeParse(candidateReport);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const report = parsed.data;

  // 1. Score & derived-metric immutability check
  if (JSON.stringify(report.traceability.scores) !== JSON.stringify(context.scores)) {
    errors.push('Report traceability.scores does not match deterministic input scores.');
  }
  if (JSON.stringify(report.sections.scoreSummary.scores) !== JSON.stringify(context.scores)) {
    errors.push('Report scoreSummary.scores does not match deterministic input scores.');
  }
  if (
    JSON.stringify(report.traceability.derivedMetrics) !== JSON.stringify(context.derivedMetrics) ||
    JSON.stringify(report.sections.scoreSummary.derivedMetrics) !== JSON.stringify(context.derivedMetrics)
  ) {
    errors.push('Report derivedMetrics does not match deterministic calculations.');
  }

  // 2. Unsupported / invented rule ID check
  const allowedRuleSet = new Set(context.matchedRuleIds);
  const citedIds = new Set<string>([
    ...report.traceability.matchedRuleIds,
    ...report.traceability.reportRuleIds,
    ...report.sections.inclusionFindings.citedRuleIds,
    ...report.sections.controlFindings.citedRuleIds,
    ...report.sections.affectionFindings.citedRuleIds,
    ...report.sections.expressedVsWantedPatterns.citedRuleIds,
    ...report.sections.matchedRuleExplanations.map((r) => r.ruleId),
  ]);

  for (const id of citedIds) {
    if (!allowedRuleSet.has(id)) {
      errors.push(`Unsupported or invented rule ID detected in report: ${id}`);
    }
  }

  // 3. Verify unverified rules are never marked isVerified=true
  const verifiedMap = new Map(context.matchedRules.map((r) => [r.rule_id, r.is_verified_for_release]));
  for (const item of report.sections.matchedRuleExplanations) {
    if (item.isVerified && verifiedMap.get(item.ruleId) !== true) {
      errors.push(`Unverified rule ${item.ruleId} was falsely marked as verified.`);
    }
  }

  // 4. Prohibited clinical/diagnostic/career-prediction claims check (exclude disclaimer text)
  const { limitationsAndDisclaimer: _disclaimer, ...narrativeSections } = report.sections;
  const serializedText = JSON.stringify(narrativeSections);
  for (const pattern of PROHIBITED_CLINICAL_OR_CAREER_CLAIM_PATTERNS) {
    if (pattern.test(serializedText)) {
      errors.push(`Prohibited claim pattern detected: ${pattern.source}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    report: errors.length === 0 ? report : undefined,
  };
}

/**
 * End-to-end Phase 6 synthetic-only report pipeline.
 * Uses deterministic template by default for unverified rules, and validates any
 * optional narrative provider output against the deterministic context.
 */
export async function generateFiroBSyntheticReport(
  request: FiroBPipelineRequest,
  options: FiroBReportGenerationOptions = {}
): Promise<{
  context: FiroBReportContextContract;
  report: FiroBSyntheticReport;
  fallbackUsed: boolean;
  validationErrors: string[];
}> {
  const context = buildValidatedFiroBReportContext(request);
  const deterministicReport = buildDeterministicSyntheticReport(context);

  if (!options.narrativeProvider) {
    const check = validateSyntheticReportAgainstContext(deterministicReport, context);
    if (!check.valid || !check.report) {
      throw new Error(`Deterministic report validation failed: ${check.errors.join('; ')}`);
    }
    return {
      context,
      report: check.report,
      fallbackUsed: false,
      validationErrors: [],
    };
  }

  const aiCandidate = await options.narrativeProvider(context);
  const validation = validateSyntheticReportAgainstContext(aiCandidate, context);

  if (!validation.valid || !validation.report) {
    if (options.strictAiValidation) {
      throw new Error(`AI report rejected: ${validation.errors.join('; ')}`);
    }
    return {
      context,
      report: {
        ...deterministicReport,
        validationWarnings: [
          ...deterministicReport.validationWarnings,
          `AI narrative rejected and replaced with deterministic template: ${validation.errors.join('; ')}`,
        ],
      },
      fallbackUsed: true,
      validationErrors: validation.errors,
    };
  }

  return {
    context,
    report: validation.report,
    fallbackUsed: false,
    validationErrors: [],
  };
}
