import { CCA30_V2_QUESTIONS, ClusterCode } from '../../data/cca30/v2/questions.js';
import { CLUSTER_CATALOG } from '../../data/cca30/v2/careerMetadata.js';
import { Cca30V2ResponseMap } from './cca30ValidationService.js';

export const ALL_CLUSTER_CODES: ClusterCode[] = [
  'HLT', 'TEC', 'ENG', 'BUS', 'LAW', 'EDU', 'CRE', 'SCI', 'AGR', 'HOS', 'TRD',
];

export type FieldEvidenceLabel =
  | 'Confirmed interest'
  | 'Worth exploring'
  | 'Experience reported; interest not established'
  | 'Conflicting evidence (interest and dislike)'
  | 'Low-priority direction (explicitly disliked)'
  | 'No clear evidence yet';

export interface FieldClusterResult {
  code: ClusterCode;
  name: string;
  q13Points: number;
  q14Points: number;
  q15Points: number;
  positiveInterestPoints: number;
  experienceCount: number;
  experiencePoints: number;
  dislikePoints: number;
  fieldScore: number;
  evidenceLabel: FieldEvidenceLabel;
  disliked: boolean;
  explicitDislike: boolean;
  conflictingEvidence: boolean;
}

export interface FieldScoringResult {
  clusters: Record<ClusterCode, FieldClusterResult>;
  rankedClusters: FieldClusterResult[];
  lowOverallExposure: boolean;
  openToAllFields: boolean;
}

/**
 * Deterministic 11-cluster scoring per CCA30_v2_scoring_implementation_spec.md Section 3:
 * FieldScore_c = Q13_c + Q14_c + Q15_c + min(0.5 * ExperienceCount_c, 2) - DislikePoints_c
 * Max positive = 7 (per spec), Min = -2.
 */
export function scoreFieldClusters(responseMap: Cca30V2ResponseMap): FieldScoringResult {
  const q13: Record<ClusterCode, number> = Object.fromEntries(ALL_CLUSTER_CODES.map((c) => [c, 0])) as Record<ClusterCode, number>;
  const q14: Record<ClusterCode, number> = Object.fromEntries(ALL_CLUSTER_CODES.map((c) => [c, 0])) as Record<ClusterCode, number>;
  const q15: Record<ClusterCode, number> = Object.fromEntries(ALL_CLUSTER_CODES.map((c) => [c, 0])) as Record<ClusterCode, number>;
  const expCount: Record<ClusterCode, number> = Object.fromEntries(ALL_CLUSTER_CODES.map((c) => [c, 0])) as Record<ClusterCode, number>;
  const dislike: Record<ClusterCode, number> = Object.fromEntries(ALL_CLUSTER_CODES.map((c) => [c, 0])) as Record<ClusterCode, number>;

  let lowOverallExposure = false;
  let openToAllFields = false;

  const qMap = new Map(CCA30_V2_QUESTIONS.map((q) => [q.questionId, q]));

  const resolveCodes = (qId: string, optionIds: string[]): string[] => {
    const q = qMap.get(qId);
    if (!q?.options) return [];
    const optById = new Map(q.options.map((o) => [o.optionId, o]));
    return optionIds.map((id) => optById.get(id)?.scoringCode).filter((c): c is string => Boolean(c));
  };

  // Q13 (select two)
  const r13 = responseMap.Q13;
  if (r13?.format === 'select_two') {
    for (const code of resolveCodes('Q13', r13.selectedOptionIds)) {
      if (code in q13) q13[code as ClusterCode] += 1;
    }
  }

  // Q14 (select two)
  const r14 = responseMap.Q14;
  if (r14?.format === 'select_two') {
    for (const code of resolveCodes('Q14', r14.selectedOptionIds)) {
      if (code in q14) q14[code as ClusterCode] += 1;
    }
  }

  // Q15 (single choice)
  const r15 = responseMap.Q15;
  if (r15?.format === 'single_choice') {
    for (const code of resolveCodes('Q15', [r15.selectedOptionId])) {
      if (code in q15) q15[code as ClusterCode] += 1;
    }
  }

  // Q16 (experience ticks + exclusive L)
  const r16 = responseMap.Q16;
  if (r16?.format === 'select_all_with_exclusive') {
    for (const code of resolveCodes('Q16', r16.selectedOptionIds)) {
      if (code === 'NONE_OF_THESE_YET') {
        lowOverallExposure = true;
      } else if (code in expCount) {
        expCount[code as ClusterCode] += 1;
      }
    }
  }

  // Q17 (up to 2 dislikes + exclusive L)
  const r17 = responseMap.Q17;
  if (r17?.format === 'select_up_to_two_with_exclusive') {
    for (const code of resolveCodes('Q17', r17.selectedOptionIds)) {
      if (code === 'NONE_OPEN_TO_ALL') {
        openToAllFields = true;
      } else if (code in dislike) {
        dislike[code as ClusterCode] += 1;
      }
    }
  }

  const clusters = {} as Record<ClusterCode, FieldClusterResult>;
  for (const code of ALL_CLUSTER_CODES) {
    const interestPoints = q13[code] + q14[code] + q15[code];
    const experiencePoints = Math.min(0.5 * expCount[code], 2);
    const dislikePoints = dislike[code];
    const fieldScore = interestPoints + experiencePoints - dislikePoints;
    const explicitDislike = dislikePoints > 0;
    const conflictingEvidence = interestPoints > 0 && explicitDislike;

    let evidenceLabel: FieldEvidenceLabel = 'No clear evidence yet';
    if (conflictingEvidence) {
      evidenceLabel = 'Conflicting evidence (interest and dislike)';
    } else if (explicitDislike) {
      evidenceLabel = 'Low-priority direction (explicitly disliked)';
    } else if (interestPoints > 0 && expCount[code] > 0) {
      evidenceLabel = 'Confirmed interest';
    } else if (interestPoints > 0) {
      evidenceLabel = 'Worth exploring';
    } else if (expCount[code] > 0) {
      evidenceLabel = 'Experience reported; interest not established';
    }

    clusters[code] = {
      code,
      name: CLUSTER_CATALOG[code].name,
      q13Points: q13[code],
      q14Points: q14[code],
      q15Points: q15[code],
      positiveInterestPoints: interestPoints,
      experienceCount: expCount[code],
      experiencePoints,
      dislikePoints,
      fieldScore,
      evidenceLabel,
      disliked: explicitDislike,
      explicitDislike,
      conflictingEvidence,
    };
  }

  const rankedClusters = Object.values(clusters).sort((a, b) => {
    if (b.fieldScore !== a.fieldScore) return b.fieldScore - a.fieldScore;
    return ALL_CLUSTER_CODES.indexOf(a.code) - ALL_CLUSTER_CODES.indexOf(b.code);
  });

  return {
    clusters,
    rankedClusters,
    lowOverallExposure,
    openToAllFields,
  };
}
