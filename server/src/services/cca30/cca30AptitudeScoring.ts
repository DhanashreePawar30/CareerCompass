import { AptitudeArea, CCA30_V2_QUESTIONS } from '../../data/cca30/v2/questions.js';
import { Cca30V2ResponseMap } from './cca30ValidationService.js';

export type AptitudeBand = 'Developing' | 'Moderate' | 'Strong';

export interface AptitudeCategoryResult {
  area: AptitudeArea;
  score: number;
  maxScore: number;
  band: AptitudeBand;
  supportiveMessage: string;
}

export interface AptitudeScoringResult {
  totalScore: number;
  maxTotalScore: 10;
  categories: Record<AptitudeArea, AptitudeCategoryResult>;
  disclaimer: string;
}

const BAND_MESSAGES: Record<AptitudeBand, string> = {
  Developing: 'This reasoning area is worth building through guided practice.',
  Moderate: 'You show a solid foundation in this reasoning area that can grow further.',
  Strong: 'You demonstrated strong reasoning in this area on these items.',
};

function computeBand(area: AptitudeArea, score: number): AptitudeBand {
  if (area === 'Abstract and spatial') {
    if (score >= 3) return 'Strong';
    if (score === 2) return 'Moderate';
    return 'Developing';
  }
  // Numerical & Verbal (max 3)
  if (score === 3) return 'Strong';
  if (score === 2) return 'Moderate';
  return 'Developing';
}

/**
 * Server-side deterministic Aptitude scoring for Q18–Q27.
 * Never exposes correctOptionId to clients.
 */
export function scoreAptitude(responseMap: Cca30V2ResponseMap): AptitudeScoringResult {
  const areaScores: Record<AptitudeArea, number> = {
    Numerical: 0,
    Verbal: 0,
    'Abstract and spatial': 0,
  };
  const areaMax: Record<AptitudeArea, number> = {
    Numerical: 3,
    Verbal: 3,
    'Abstract and spatial': 4,
  };

  for (const q of CCA30_V2_QUESTIONS) {
    if (q.section !== 'C' || !q.aptitudeArea || !q.correctOptionId) continue;
    const resp = responseMap[q.questionId];
    if (resp && resp.format === 'aptitude_mcq' && resp.selectedOptionId === q.correctOptionId) {
      areaScores[q.aptitudeArea] += 1;
    }
  }

  const areas: AptitudeArea[] = ['Numerical', 'Verbal', 'Abstract and spatial'];
  const categories = {} as Record<AptitudeArea, AptitudeCategoryResult>;
  let totalScore = 0;

  for (const area of areas) {
    const score = areaScores[area];
    totalScore += score;
    const band = computeBand(area, score);
    categories[area] = {
      area,
      score,
      maxScore: areaMax[area],
      band,
      supportiveMessage: BAND_MESSAGES[band],
    };
  }

  return {
    totalScore,
    maxTotalScore: 10,
    categories,
    disclaimer:
      'Aptitude bands are provisional screening indicators, not validated psychometric norms.',
  };
}
