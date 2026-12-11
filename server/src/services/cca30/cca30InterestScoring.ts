import {
  CCA30_V2_QUESTIONS,
  RatingValue,
  RiasecCode,
} from '../../data/cca30/v2/questions.js';
import { Cca30V2ResponseMap } from './cca30ValidationService.js';

export const RIASEC_DIMENSIONS: RiasecCode[] = ['R', 'I', 'A', 'S', 'E', 'C'];

export const RIASEC_LABELS: Record<RiasecCode, string> = {
  R: 'Realistic',
  I: 'Investigative',
  A: 'Artistic',
  S: 'Social',
  E: 'Enterprising',
  C: 'Conventional',
};

export type AbsoluteInterestLevel = 'High' | 'Medium' | 'Low' | 'Insufficient evidence';

export interface RiasecDimensionResult {
  code: RiasecCode;
  label: string;
  pickOnePoints: number;
  pickOneShare: number;
  pickOneNormalized: number | null;
  ratingPoints: number;
  validRatingCount: number;
  haventTriedCount: number;
  ratingShare: number | null;
  combinedScore: number | null;
  relativeRankingIndex: number | null;
  absoluteLevel: AbsoluteInterestLevel;
  insufficientExposure: boolean;
}

export type UniformRatingPattern =
  | 'NONE'
  | 'ALL_LIKE_A_LOT'
  | 'ALL_ITS_OKAY'
  | 'ALL_NOT_FOR_ME'
  | 'ALL_HAVENT_TRIED';

export interface RiasecResult {
  dimensions: Record<RiasecCode, RiasecDimensionResult>;
  rankedOrder: RiasecCode[];
  topThreeCode: string;
  hasTiesInTopThree: boolean;
  dataQualityFlags: {
    allRatingsIdentical: boolean;
    uniformRatingPattern: UniformRatingPattern;
    moreThanHalfHaventTried: boolean;
    totalRatingsSubmitted: number;
    totalHaventTried: number;
    lowExposureDimensions: RiasecCode[];
    notes: string[];
  };
}

const RATING_POINTS: Record<Exclude<RatingValue, 'HAVENT_TRIED'>, number> = {
  LIKE_A_LOT: 2,
  ITS_OKAY: 1,
  NOT_FOR_ME: 0,
};

/**
 * Deterministic RIASEC scoring per CCA30_v2_scoring_implementation_spec.md Section 2:
 * - Q1–Q6: 1 pt per pick (max 6), P_d = points/6, P_norm_d = P_d / P_max
 * - Q7–Q12: LIKE_A_LOT=2, ITS_OKAY=1, NOT_FOR_ME=0, HAVENT_TRIED=excluded
 *   R_d = rating_points_d / (2 * valid_ratings_d); if valid_ratings_d < 3 => R_d unavailable
 * - Combined: S_d = 0.40 * P_norm_d + 0.60 * R_d (or fallback to whichever source exists)
 * - Relative ranking index = round(100 * S_d, 1)
 * - Absolute level uses R_d only: >=0.75 High, >=0.50 Medium, <0.50 Low, <3 valid => Insufficient evidence
 */
export function scoreRiasecInterests(responseMap: Cca30V2ResponseMap): RiasecResult {
  const pickOnePoints: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const ratingPoints: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const validRatingCount: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const haventTriedCount: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };

  const allSubmittedRatingValues: RatingValue[] = [];

  for (const q of CCA30_V2_QUESTIONS) {
    if (q.section !== 'A') continue;
    const resp = responseMap[q.questionId];
    if (!resp) continue;

    if (q.format === 'single_choice' && resp.format === 'single_choice') {
      const opt = (q.options ?? []).find((o) => o.optionId === resp.selectedOptionId);
      if (opt && (opt.scoringCode as RiasecCode) in pickOnePoints) {
        pickOnePoints[opt.scoringCode as RiasecCode] += 1;
      }
    } else if (q.format === 'rating_grid_6' && resp.format === 'rating_grid_6') {
      for (const act of q.activities ?? []) {
        const val = resp.ratings[act.activityId];
        if (!val) continue;
        allSubmittedRatingValues.push(val);
        if (val === 'HAVENT_TRIED') {
          haventTriedCount[act.riasecCode] += 1;
        } else {
          validRatingCount[act.riasecCode] += 1;
          ratingPoints[act.riasecCode] += RATING_POINTS[val];
        }
      }
    }
  }

  const pickOneShares: Record<RiasecCode, number> = {
    R: pickOnePoints.R / 6,
    I: pickOnePoints.I / 6,
    A: pickOnePoints.A / 6,
    S: pickOnePoints.S / 6,
    E: pickOnePoints.E / 6,
    C: pickOnePoints.C / 6,
  };
  const pMax = Math.max(...Object.values(pickOneShares));

  const dimensions = {} as Record<RiasecCode, RiasecDimensionResult>;
  const lowExposureDimensions: RiasecCode[] = [];

  for (const d of RIASEC_DIMENSIONS) {
    const pNorm = pMax > 0 ? pickOneShares[d] / pMax : null;
    const vCount = validRatingCount[d];
    const insufficientExposure = vCount < 3;
    if (insufficientExposure) {
      lowExposureDimensions.push(d);
    }

    const rShare = !insufficientExposure ? ratingPoints[d] / (2 * vCount) : null;

    let combined: number | null = null;
    if (pNorm !== null && rShare !== null) {
      combined = 0.4 * pNorm + 0.6 * rShare;
    } else if (pNorm !== null) {
      combined = pNorm;
    } else if (rShare !== null) {
      combined = rShare;
    }

    let absoluteLevel: AbsoluteInterestLevel = 'Insufficient evidence';
    if (rShare !== null) {
      if (rShare >= 0.75) absoluteLevel = 'High';
      else if (rShare >= 0.5) absoluteLevel = 'Medium';
      else absoluteLevel = 'Low';
    }

    dimensions[d] = {
      code: d,
      label: RIASEC_LABELS[d],
      pickOnePoints: pickOnePoints[d],
      pickOneShare: Number(pickOneShares[d].toFixed(4)),
      pickOneNormalized: pNorm !== null ? Number(pNorm.toFixed(4)) : null,
      ratingPoints: ratingPoints[d],
      validRatingCount: vCount,
      haventTriedCount: haventTriedCount[d],
      ratingShare: rShare !== null ? Number(rShare.toFixed(4)) : null,
      combinedScore: combined !== null ? Number(combined.toFixed(4)) : null,
      relativeRankingIndex: combined !== null ? Math.round(combined * 1000) / 10 : null,
      absoluteLevel,
      insufficientExposure,
    };
  }

  // Sort by combinedScore desc, tie-break by pickOneShare desc, preserve deterministic order if still tied
  const rankedOrder = [...RIASEC_DIMENSIONS].sort((a, b) => {
    const sA = dimensions[a].combinedScore ?? -1;
    const sB = dimensions[b].combinedScore ?? -1;
    if (Math.abs(sB - sA) > 1e-9) return sB - sA;
    const pA = dimensions[a].pickOneShare;
    const pB = dimensions[b].pickOneShare;
    if (Math.abs(pB - pA) > 1e-9) return pB - pA;
    return RIASEC_DIMENSIONS.indexOf(a) - RIASEC_DIMENSIONS.indexOf(b);
  });

  // Check if there is an unresolved tie at rank 3/4
  const third = dimensions[rankedOrder[2]];
  const fourth = dimensions[rankedOrder[3]];
  const hasTiesInTopThree =
    (third.combinedScore ?? -1) === (fourth.combinedScore ?? -1) &&
    third.pickOneShare === fourth.pickOneShare;

  const topThreeCode = rankedOrder.slice(0, 3).join('');

  // Data-quality flags
  const totalRatingsSubmitted = allSubmittedRatingValues.length;
  const totalHaventTried = allSubmittedRatingValues.filter((v) => v === 'HAVENT_TRIED').length;
  const uniqueRatings = new Set(allSubmittedRatingValues);
  const allRatingsIdentical = totalRatingsSubmitted === 36 && uniqueRatings.size === 1;
  const moreThanHalfHaventTried = totalHaventTried > 18;

  let uniformRatingPattern: UniformRatingPattern = 'NONE';
  if (allRatingsIdentical) {
    const onlyVal = allSubmittedRatingValues[0];
    if (onlyVal === 'LIKE_A_LOT') uniformRatingPattern = 'ALL_LIKE_A_LOT';
    else if (onlyVal === 'ITS_OKAY') uniformRatingPattern = 'ALL_ITS_OKAY';
    else if (onlyVal === 'NOT_FOR_ME') uniformRatingPattern = 'ALL_NOT_FOR_ME';
    else if (onlyVal === 'HAVENT_TRIED') uniformRatingPattern = 'ALL_HAVENT_TRIED';
  }

  const notes: string[] = [];
  if (uniformRatingPattern === 'ALL_LIKE_A_LOT') {
    notes.push("All 36 activity ratings were 'Like it a lot'; uniform positive responses may not reliably differentiate your top interests.");
  } else if (uniformRatingPattern === 'ALL_ITS_OKAY') {
    notes.push("All 36 activity ratings were 'It's okay'; insufficient differentiation across activity interests.");
  } else if (uniformRatingPattern === 'ALL_NOT_FOR_ME') {
    notes.push("All 36 activity ratings were 'Not for me'; low interest differentiation and insufficient positive activity evidence.");
  } else if (uniformRatingPattern === 'ALL_HAVENT_TRIED') {
    notes.push("All 36 activity ratings were 'Haven't tried it'; insufficient activity evidence—consider low-cost exploration.");
  }
  if (moreThanHalfHaventTried && uniformRatingPattern !== 'ALL_HAVENT_TRIED') {
    notes.push('More than half of the activity ratings were marked "Haven\'t tried it"; consider low-cost exploration.');
  }
  if (lowExposureDimensions.length > 0) {
    notes.push(
      `Fewer than 3 rated activities for: ${lowExposureDimensions.map((d) => RIASEC_LABELS[d]).join(', ')}.`
    );
  }

  return {
    dimensions,
    rankedOrder,
    topThreeCode,
    hasTiesInTopThree,
    dataQualityFlags: {
      allRatingsIdentical,
      uniformRatingPattern,
      moreThanHalfHaventTried,
      totalRatingsSubmitted,
      totalHaventTried,
      lowExposureDimensions,
      notes,
    },
  };
}
