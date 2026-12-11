import { CCA30_CAREER_METADATA_VERSION } from '../../data/cca30/v2/careerMetadata.js';
import { CCA30_V2_VERSION } from '../../data/cca30/v2/questions.js';
import { AptitudeScoringResult, scoreAptitude } from './cca30AptitudeScoring.js';
import { FieldScoringResult, scoreFieldClusters } from './cca30FieldScoring.js';
import { RiasecResult, scoreRiasecInterests } from './cca30InterestScoring.js';
import { scoreWorkPreferences, WorkPreferencesResult } from './cca30PreferenceScoring.js';
import {
  CareerExplorationRecommendation,
  generateCca30Recommendations,
} from './cca30RecommendationService.js';
import {
  Cca30V2ResponseItem,
  indexResponsesByQuestionId,
  ProfileIntake,
} from './cca30ValidationService.js';

export const CCA30_SCORING_ALGORITHM_VERSION = 'cca30-v2.0.0' as const;

export interface Cca30ScoredResult {
  questionBankVersion: typeof CCA30_V2_VERSION;
  scoringAlgorithmVersion: typeof CCA30_SCORING_ALGORITHM_VERSION;
  careerMetadataVersion: typeof CCA30_CAREER_METADATA_VERSION;
  isValidatedPsychometricInstrument: false;
  firoBIncludedInRanking: false;
  riasec: RiasecResult;
  fieldClusters: FieldScoringResult;
  aptitude: AptitudeScoringResult;
  workPreferences: WorkPreferencesResult;
  recommendations: CareerExplorationRecommendation[];
  limitations: string;
}

/**
 * Pure deterministic CCA30 v2 scoring & recommendation orchestrator.
 * Does NOT use FIRO-B scores in initial CCA30 ranking.
 */
export function scoreCca30Attempt(params: {
  responses: Cca30V2ResponseItem[];
  profileIntake?: ProfileIntake;
}): Cca30ScoredResult {
  const responseMap = indexResponsesByQuestionId(params.responses);

  const riasec = scoreRiasecInterests(responseMap);
  const fieldClusters = scoreFieldClusters(responseMap);
  const aptitude = scoreAptitude(responseMap);
  const workPreferences = scoreWorkPreferences(responseMap);

  const recommendations = generateCca30Recommendations({
    riasec,
    fieldClusters,
    aptitude,
    workPreferences,
    profileIntake: params.profileIntake,
  });

  return {
    questionBankVersion: CCA30_V2_VERSION,
    scoringAlgorithmVersion: CCA30_SCORING_ALGORITHM_VERSION,
    careerMetadataVersion: CCA30_CAREER_METADATA_VERSION,
    isValidatedPsychometricInstrument: false,
    firoBIncludedInRanking: false,
    riasec,
    fieldClusters,
    aptitude,
    workPreferences,
    recommendations,
    limitations:
      'CCA30 v2 is a provisional career-exploration screening assessment, not a validated psychometric instrument or career guarantee.',
  };
}
