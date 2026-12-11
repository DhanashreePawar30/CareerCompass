import {
  CCA30_CAREER_METADATA,
  CareerMetadataEntry,
  CLUSTER_CATALOG,
  MetadataReviewStatus,
  normalizeSecondaryClusters,
  normalizeWorkSettings,
} from '../../data/cca30/v2/careerMetadata.js';
import { TrainingHorizonCode } from '../../data/cca30/v2/questions.js';
import { AptitudeScoringResult } from './cca30AptitudeScoring.js';
import { FieldScoringResult } from './cca30FieldScoring.js';
import { RIASEC_LABELS, RiasecResult } from './cca30InterestScoring.js';
import { ProfileIntake } from './cca30ValidationService.js';
import { WORK_SETTING_LABELS, WORK_VALUE_LABELS, WorkPreferencesResult } from './cca30PreferenceScoring.js';

export type ConfidenceLabel = 'High' | 'Moderate' | 'Exploratory' | 'Insufficient evidence';

export interface ComponentEvaluation {
  riasecMatch: 'Strong' | 'Partial' | 'Weak' | 'Unavailable';
  fieldMatch:
    | 'Confirmed interest'
    | 'Worth exploring'
    | 'Conflicting evidence (interest + dislike)'
    | 'Low-priority (explicitly disliked)'
    | 'Neutral';
  reasoningMatch: 'Strong' | 'Moderate' | 'Developing (worth building)' | 'Unavailable';
  valuesMatch: 'Aligned' | 'Partial' | 'No overlap' | 'Unavailable';
  workSettingMatch: 'Aligned' | 'Different setting' | 'Unavailable';
  trainingHorizonStatus: 'Within horizon' | 'Longer path than you said' | 'Undecided';
  eligibilityStatus: 'Typical stream aligned' | 'Alternative pathway suggested' | 'Mandatory subject requirement note';
}

export interface EvidenceBreakdown {
  positiveInterestEvidence: string[];
  negativeInterestEvidence: string[];
  riasecAlignment: string;
  aptitudeRelevance: string;
  academicEligibility: string;
  trainingCompatibility: string;
  missingInformation: string[];
}

export interface CareerExplorationRecommendation {
  careerId: string;
  careerName: string;
  primaryCluster: string;
  primaryClusterName: string;
  secondaryClusters?: string[];
  secondaryClusterNames?: string[];
  /** @deprecated Kept for historical compatibility; prefer secondaryClusters. */
  secondaryCluster?: string;
  /** @deprecated Kept for historical compatibility; prefer secondaryClusterNames. */
  secondaryClusterName?: string;
  confidenceLabel: ConfidenceLabel;
  metadataReviewStatus: MetadataReviewStatus;
  hasUnverifiedSources: boolean;
  explanation: string;
  matchingEvidence: string[];
  evidenceBreakdown: EvidenceBreakdown;
  components: ComponentEvaluation;
  skillsToDevelop: string[];
  academicPrerequisites: string[];
  alternativePathways: string[];
  typicalTrainingDuration: string;
  trainingHorizonNote?: string;
  eligibilityNote: string;
  jurisdictionContext: string;
  summary: string;
}

const HORIZON_RANK: Record<Exclude<TrainingHorizonCode, 'UNDECIDED'>, number> = {
  UP_TO_1_YEAR: 1,
  ABOUT_3_TO_4_YEARS: 2,
  ABOUT_5_TO_6_YEARS: 3,
  SEVEN_OR_MORE_YEARS: 4,
};

function evaluateTrainingHorizon(
  careerHorizon: Exclude<TrainingHorizonCode, 'UNDECIDED'>,
  studentHorizon: TrainingHorizonCode | null
): { status: ComponentEvaluation['trainingHorizonStatus']; note?: string } {
  if (!studentHorizon || studentHorizon === 'UNDECIDED') {
    return {
      status: 'Undecided',
      note: 'You selected "I am not sure yet" for training length; review the typical training duration as you explore.',
    };
  }
  if (HORIZON_RANK[careerHorizon] > HORIZON_RANK[studentHorizon]) {
    return {
      status: 'Longer path than you said',
      note: 'Longer path than you said — shown so you can weigh the extra study time against your interest.',
    };
  }
  return { status: 'Within horizon' };
}

function evaluateEligibility(
  career: CareerMetadataEntry,
  intake?: ProfileIntake
): { status: ComponentEvaluation['eligibilityStatus']; note: string; missingIntake: boolean } {
  if (!intake) {
    return {
      status: 'Typical stream aligned',
      note: `Education intake not provided. Typical entry streams: ${career.educationPrerequisites.typicalStreams.join(', ')}.`,
      missingIntake: true,
    };
  }

  const streamText = `${intake.streamOrMainSubjects} ${intake.bestSubjects.join(' ')}`.toLowerCase();
  const mandatory = career.educationPrerequisites.mandatorySubjects ?? [];

  if (mandatory.length > 0) {
    const missingMandatory = mandatory.filter((subj) => !streamText.includes(subj.toLowerCase()));
    if (missingMandatory.length > 0 && intake.educationStage !== 'CLASS_9_10') {
      return {
        status: 'Mandatory subject requirement note',
        note:
          `${career.educationPrerequisites.mandatoryQualificationNote ?? `Requires ${mandatory.join(', ')}.`} ` +
          `Alternative pathways to explore: ${career.educationPrerequisites.alternativePathways.join('; ')}.`,
        missingIntake: false,
      };
    }
  }

  const streamMatched = career.educationPrerequisites.typicalStreams.some((ts) =>
    ts.toLowerCase().includes('any stream') ||
    streamText.split(/[\s,;/]+/).some((tok) => tok.length > 2 && ts.toLowerCase().includes(tok))
  );

  if (streamMatched) {
    return {
      status: 'Typical stream aligned',
      note: `Your subjects (${intake.streamOrMainSubjects}) align with typical entry routes.`,
      missingIntake: false,
    };
  }

  return {
    status: 'Alternative pathway suggested',
    note: `Your current stream differs from the most common route; alternative pathways include: ${career.educationPrerequisites.alternativePathways.join('; ')}.`,
    missingIntake: false,
  };
}

/**
 * Generates transparent, component-level career exploration recommendations.
 * - Uses ONLY CCA30 v2 results + reviewed careerMetadata + optional profile intake.
 * - NEVER uses FIRO-B scores in initial CCA30 ranking.
 * - NEVER fabricates overall fit percentages or missing metadata.
 * - Separates positive and negative evidence, flags uniform rating patterns,
 *   and refuses High/Moderate confidence when evidence is weak or contradictory.
 */
export function generateCca30Recommendations(params: {
  riasec: RiasecResult;
  fieldClusters: FieldScoringResult;
  aptitude: AptitudeScoringResult;
  workPreferences: WorkPreferencesResult;
  profileIntake?: ProfileIntake;
  careerCatalog?: CareerMetadataEntry[];
  includePendingReview?: boolean;
  limit?: number;
}): CareerExplorationRecommendation[] {
  const {
    riasec,
    fieldClusters,
    aptitude,
    workPreferences,
    profileIntake,
    careerCatalog = CCA30_CAREER_METADATA,
    includePendingReview = false,
    limit = 6,
  } = params;

  const eligibleCatalog = includePendingReview
    ? careerCatalog
    : careerCatalog.filter(
        (c) => c.metadataReviewStatus === 'PROTOTYPE_ACTIVE' || c.metadataReviewStatus === 'EXPERT_APPROVED'
      );

  const topThreeSet = new Set(riasec.rankedOrder.slice(0, 3));
  const hasInsufficientRiasec = riasec.dataQualityFlags.lowExposureDimensions.length >= 4;
  const uniformPattern = riasec.dataQualityFlags.uniformRatingPattern;
  const allAptitudeDeveloping = Object.values(aptitude.categories).every(
    (cat) => cat.band === 'Developing'
  );

  const scored = eligibleCatalog.map((career) => {
    const positiveInterestEvidence: string[] = [];
    const negativeInterestEvidence: string[] = [];
    const missingInformation: string[] = [];
    let agreementPoints = 0;
    let evaluatedComponents = 0;

    // 1. RIASEC Interest Match
    let riasecMatch: ComponentEvaluation['riasecMatch'] = 'Unavailable';
    let riasecAlignment = 'RIASEC profile metadata unavailable.';
    if (career.riasecProfile.length > 0) {
      evaluatedComponents += 1;
      const overlap = career.riasecProfile.filter((code) => topThreeSet.has(code));
      const profileNames = career.riasecProfile.map((c) => RIASEC_LABELS[c]).join(', ');
      if (uniformPattern === 'ALL_NOT_FOR_ME' || uniformPattern === 'ALL_HAVENT_TRIED') {
        riasecMatch = overlap.length > 0 ? 'Partial' : 'Weak';
        agreementPoints += overlap.length > 0 ? 0.5 : 0;
        riasecAlignment = `Limited activity evidence (${uniformPattern.toLowerCase().replace(/_/g, ' ')}); career profile is ${profileNames}.`;
        negativeInterestEvidence.push('Uniform negative or untried activity ratings reduce RIASEC certainty');
      } else if (overlap.length >= 2 || (career.riasecProfile.length === 1 && overlap.length === 1)) {
        riasecMatch = 'Strong';
        agreementPoints += 3;
        positiveInterestEvidence.push(`${overlap.map((c) => RIASEC_LABELS[c]).join(' and ')} activity interests`);
        riasecAlignment = `Strong overlap with ${overlap.map((c) => RIASEC_LABELS[c]).join(' and ')} (career profile: ${profileNames}).`;
      } else if (overlap.length === 1) {
        riasecMatch = 'Partial';
        agreementPoints += 1.5;
        positiveInterestEvidence.push(`${RIASEC_LABELS[overlap[0]]} activity interest`);
        riasecAlignment = `Partial overlap on ${RIASEC_LABELS[overlap[0]]} (career profile: ${profileNames}).`;
      } else {
        riasecMatch = 'Weak';
        riasecAlignment = `Low overlap with your top three RIASEC dimensions (career profile: ${profileNames}).`;
      }
    } else {
      missingInformation.push('Career RIASEC profile');
    }

    // 2. Field Cluster Match (primary + multiple secondaryClusters; separate positive vs explicit dislike)
    evaluatedComponents += 1;
    const primary = fieldClusters.clusters[career.primaryCluster];
    const secondaryList = normalizeSecondaryClusters(career);
    let bestCluster = primary;
    for (const secCode of secondaryList) {
      const sec = fieldClusters.clusters[secCode];
      if (sec && sec.fieldScore > bestCluster.fieldScore) {
        bestCluster = sec;
      }
    }

    let fieldMatch: ComponentEvaluation['fieldMatch'] = 'Neutral';
    if (bestCluster.conflictingEvidence) {
      fieldMatch = 'Conflicting evidence (interest + dislike)';
      agreementPoints -= 0.5;
      positiveInterestEvidence.push(`selected ${bestCluster.name} in interest items (Q13–Q15)`);
      negativeInterestEvidence.push(`explicitly marked ${bestCluster.name} as a disliked field in Q17`);
    } else if (bestCluster.explicitDislike) {
      fieldMatch = 'Low-priority (explicitly disliked)';
      agreementPoints -= 3.0;
      negativeInterestEvidence.push(`explicitly marked ${bestCluster.name} as a disliked field in Q17`);
    } else if (bestCluster.evidenceLabel === 'Confirmed interest') {
      fieldMatch = 'Confirmed interest';
      agreementPoints += 2.5;
      positiveInterestEvidence.push(`confirmed interest and experience in ${bestCluster.name}`);
    } else if (bestCluster.evidenceLabel === 'Worth exploring') {
      fieldMatch = 'Worth exploring';
      agreementPoints += 1.5;
      positiveInterestEvidence.push(`selected ${bestCluster.name} as a field of interest`);
    } else if (bestCluster.experienceCount > 0) {
      positiveInterestEvidence.push(`prior experience reported in ${bestCluster.name}`);
    }

    // Also note if primary cluster was explicitly disliked even when secondary was higher
    if (primary.explicitDislike && bestCluster.code !== primary.code) {
      negativeInterestEvidence.push(`primary cluster ${primary.name} was marked disliked in Q17`);
    }

    // 3. Reasoning / Aptitude Match (soft signal only)
    let reasoningMatch: ComponentEvaluation['reasoningMatch'] = 'Unavailable';
    let aptitudeRelevance = 'Reasoning requirements metadata unavailable.';
    if (career.reasoningRequirements && career.reasoningRequirements.length > 0) {
      evaluatedComponents += 1;
      const strongAreas = career.reasoningRequirements.filter(
        (area) => aptitude.categories[area]?.band === 'Strong'
      );
      const moderateOrStrong = career.reasoningRequirements.filter((area) => {
        const b = aptitude.categories[area]?.band;
        return b === 'Strong' || b === 'Moderate';
      });
      if (strongAreas.length > 0) {
        reasoningMatch = 'Strong';
        agreementPoints += 1.5;
        aptitudeRelevance = `Strong performance in relevant ${strongAreas.join(' and ')} reasoning.`;
      } else if (moderateOrStrong.length > 0) {
        reasoningMatch = 'Moderate';
        agreementPoints += 0.75;
        aptitudeRelevance = `Moderate performance in relevant ${moderateOrStrong.join(' and ')} reasoning.`;
      } else {
        reasoningMatch = 'Developing (worth building)';
        aptitudeRelevance = `Relevant areas (${career.reasoningRequirements.join(', ')}) are currently in the Developing band—can be built with practice.`;
      }
    } else {
      missingInformation.push('Reasoning requirements');
    }

    // 4. Work Values Match (only if metadata exists)
    let valuesMatch: ComponentEvaluation['valuesMatch'] = 'Unavailable';
    if (career.workValues && career.workValues.length > 0 && workPreferences.selectedValues.length > 0) {
      evaluatedComponents += 1;
      const matchedVals = workPreferences.selectedValues.filter((v) => career.workValues!.includes(v));
      if (matchedVals.length === workPreferences.selectedValues.length) {
        valuesMatch = 'Aligned';
        agreementPoints += 1;
        positiveInterestEvidence.push(`aligned work values (${matchedVals.map((v) => WORK_VALUE_LABELS[v].toLowerCase()).join(', ')})`);
      } else if (matchedVals.length > 0) {
        valuesMatch = 'Partial';
        agreementPoints += 0.5;
      } else {
        valuesMatch = 'No overlap';
      }
    } else if (!career.workValues || career.workValues.length === 0) {
      missingInformation.push('Career work-values metadata');
    }

    // 5. Work Setting Match (supports multiple workSettings)
    let workSettingMatch: ComponentEvaluation['workSettingMatch'] = 'Unavailable';
    const settings = normalizeWorkSettings(career);
    if (settings.length > 0 && workPreferences.workSetting) {
      evaluatedComponents += 1;
      if (settings.includes(workPreferences.workSetting)) {
        workSettingMatch = 'Aligned';
        agreementPoints += 1;
        positiveInterestEvidence.push(`preferred ${WORK_SETTING_LABELS[workPreferences.workSetting].toLowerCase()} setting`);
      } else {
        workSettingMatch = 'Different setting';
      }
    } else if (settings.length === 0) {
      missingInformation.push('Work-setting metadata');
    }

    // 6. Training Horizon & Eligibility
    const trainingEval = evaluateTrainingHorizon(career.trainingHorizon, workPreferences.trainingHorizon);
    const eligibilityEval = evaluateEligibility(career, profileIntake);
    if (eligibilityEval.missingIntake) {
      missingInformation.push('Student education intake');
    }

    // 7. Qualitative Confidence Label (strictly grounded in independent agreement & data quality)
    const hasPositiveRiasec = riasecMatch === 'Strong' || riasecMatch === 'Partial';
    const hasCleanPositiveField = fieldMatch === 'Confirmed interest' || fieldMatch === 'Worth exploring';
    const hasConflictOrDislike =
      fieldMatch === 'Conflicting evidence (interest + dislike)' ||
      fieldMatch === 'Low-priority (explicitly disliked)';

    const positiveIndependentSources =
      (hasPositiveRiasec ? 1 : 0) +
      (hasCleanPositiveField ? 1 : 0) +
      (reasoningMatch === 'Strong' || reasoningMatch === 'Moderate' ? 1 : 0) +
      (valuesMatch === 'Aligned' || valuesMatch === 'Partial' ? 1 : 0) +
      (workSettingMatch === 'Aligned' ? 1 : 0);

    let confidenceLabel: ConfidenceLabel = 'Exploratory';

    if (uniformPattern === 'ALL_NOT_FOR_ME' || uniformPattern === 'ALL_HAVENT_TRIED') {
      // Uniform negative or untried activity ratings: never High or Moderate
      if (hasConflictOrDislike || fieldMatch === 'Neutral' || allAptitudeDeveloping) {
        confidenceLabel = 'Insufficient evidence';
      } else {
        confidenceLabel = 'Exploratory';
      }
    } else if (uniformPattern === 'ALL_ITS_OKAY' || uniformPattern === 'ALL_LIKE_A_LOT') {
      // Uniform neutral or uniform positive ratings: never High
      if (hasCleanPositiveField && !hasInsufficientRiasec && positiveIndependentSources >= 2 && agreementPoints >= 3) {
        confidenceLabel = 'Moderate';
      } else if (fieldMatch === 'Neutral' && allAptitudeDeveloping) {
        confidenceLabel = 'Insufficient evidence';
      } else {
        confidenceLabel = 'Exploratory';
      }
    } else if (
      !hasInsufficientRiasec &&
      !fieldClusters.lowOverallExposure &&
      !hasConflictOrDislike &&
      hasPositiveRiasec &&
      hasCleanPositiveField &&
      positiveIndependentSources >= 3 &&
      evaluatedComponents >= 4 &&
      agreementPoints >= 5.5
    ) {
      confidenceLabel = 'High';
    } else if (!hasConflictOrDislike && positiveIndependentSources >= 2 && agreementPoints >= 3) {
      confidenceLabel = 'Moderate';
    } else if (fieldMatch === 'Low-priority (explicitly disliked)' && allAptitudeDeveloping && !hasPositiveRiasec) {
      confidenceLabel = 'Insufficient evidence';
    } else {
      confidenceLabel = 'Exploratory';
    }

    // 8. Clear, Honest Explanation
    const parts: string[] = [];
    if (fieldMatch === 'Conflicting evidence (interest + dislike)') {
      parts.push(
        `${career.careerName} shows conflicting evidence: you indicated interest in ${bestCluster.name} (Q13–Q15) or related activities, yet also marked ${bestCluster.name} as a field you would least want to work in (Q17).`
      );
    } else if (fieldMatch === 'Low-priority (explicitly disliked)') {
      parts.push(
        `${career.careerName} is a low-priority direction because you explicitly marked ${bestCluster.name} as a disliked field in Q17.`
      );
    } else if (positiveInterestEvidence.length > 0) {
      parts.push(
        `${career.careerName} is suggested to explore based on ${positiveInterestEvidence.join(', ')}.`
      );
    } else {
      parts.push(
        `${career.careerName} is included as an exploratory option across ${CLUSTER_CATALOG[career.primaryCluster].name}, though direct interest evidence is currently limited.`
      );
    }

    if (confidenceLabel === 'Insufficient evidence') {
      parts.push('Current evidence is insufficient or too uniform to establish a strong direction.');
    }
    parts.push(career.summary);

    const recommendation: CareerExplorationRecommendation = {
      careerId: career.careerId,
      careerName: career.careerName,
      primaryCluster: career.primaryCluster,
      primaryClusterName: CLUSTER_CATALOG[career.primaryCluster].name,
      ...(secondaryList.length > 0
        ? {
            secondaryClusters: secondaryList,
            secondaryClusterNames: secondaryList.map((c) => CLUSTER_CATALOG[c].name),
            secondaryCluster: secondaryList[0],
            secondaryClusterName: CLUSTER_CATALOG[secondaryList[0]].name,
          }
        : {}),
      confidenceLabel,
      metadataReviewStatus: career.metadataReviewStatus,
      hasUnverifiedSources: Boolean(
        career.sourceReferences?.some((s) => s.verificationStatus === 'NEEDS_VERIFICATION')
      ),
      explanation: parts.join(' '),
      matchingEvidence: positiveInterestEvidence,
      evidenceBreakdown: {
        positiveInterestEvidence,
        negativeInterestEvidence,
        riasecAlignment,
        aptitudeRelevance,
        academicEligibility: eligibilityEval.note,
        trainingCompatibility: trainingEval.note ?? `Matches your selected training horizon (${career.typicalTrainingDuration}).`,
        missingInformation,
      },
      components: {
        riasecMatch,
        fieldMatch,
        reasoningMatch,
        valuesMatch,
        workSettingMatch,
        trainingHorizonStatus: trainingEval.status,
        eligibilityStatus: eligibilityEval.status,
      },
      skillsToDevelop: career.skillsToDevelop,
      academicPrerequisites: career.educationPrerequisites.typicalStreams,
      alternativePathways: career.educationPrerequisites.alternativePathways,
      typicalTrainingDuration: career.typicalTrainingDuration,
      ...(trainingEval.note ? { trainingHorizonNote: trainingEval.note } : {}),
      eligibilityNote: eligibilityEval.note,
      jurisdictionContext: career.jurisdictionContext,
      summary: career.summary,
    };

    return { recommendation, sortScore: agreementPoints };
  });

  scored.sort((a, b) => b.sortScore - a.sortScore);
  return scored.slice(0, limit).map((item) => item.recommendation);
}
