import { getAuthToken } from './authService';

export type EducationStage =
  | 'CLASS_9_10'
  | 'CLASS_11_12'
  | 'UNDERGRADUATE'
  | 'POSTGRADUATE'
  | 'OTHER';

export interface ProfileIntake {
  educationStage: EducationStage;
  streamOrMainSubjects: string;
  bestSubjects: [string, string];
}

export type RatingValue = 'LIKE_A_LOT' | 'ITS_OKAY' | 'NOT_FOR_ME' | 'HAVENT_TRIED';

export type Cca30ResponseFormat =
  | 'single_choice'
  | 'rating_grid_6'
  | 'select_two'
  | 'select_all_with_exclusive'
  | 'select_up_to_two_with_exclusive'
  | 'aptitude_mcq';

export interface PublicCca30Question {
  questionId: string;
  orderIndex: number;
  section: 'A' | 'B' | 'C' | 'D';
  sectionTitle: string;
  sectionInstructions: string;
  prompt: string;
  format: Cca30ResponseFormat;
  options?: Array<{ optionId: string; text: string; isExclusive?: boolean }>;
  activities?: Array<{ activityId: string; text: string }>;
}

export type Cca30ResponseItem =
  | { questionId: string; format: 'single_choice'; selectedOptionId: string }
  | { questionId: string; format: 'aptitude_mcq'; selectedOptionId: string }
  | { questionId: string; format: 'select_two'; selectedOptionIds: string[] }
  | { questionId: string; format: 'select_all_with_exclusive'; selectedOptionIds: string[] }
  | { questionId: string; format: 'select_up_to_two_with_exclusive'; selectedOptionIds: string[] }
  | { questionId: string; format: 'rating_grid_6'; ratings: Record<string, RatingValue> };

export interface Cca30AttemptRecord {
  _id: string;
  studentRef: string;
  assessmentVersion: string;
  questionBankVersion: string;
  scoringAlgorithmVersion?: string;
  status: 'in_progress' | 'submitted' | 'scored';
  profileIntake?: ProfileIntake | null;
  rawResponses: Record<string, Cca30ResponseItem>;
  results?: Cca30ScoredResult | null;
  submittedAt?: string | null;
}

export interface Cca30ScoredResult {
  questionBankVersion: string;
  scoringAlgorithmVersion: string;
  careerMetadataVersion: string;
  isValidatedPsychometricInstrument: false;
  firoBIncludedInRanking: false;
  riasec: {
    dimensions: Record<string, {
      code: string;
      label: string;
      pickOnePoints: number;
      ratingShare: number | null;
      relativeRankingIndex: number | null;
      absoluteLevel: string;
      insufficientExposure: boolean;
    }>;
    rankedOrder: string[];
    topThreeCode: string;
    hasTiesInTopThree: boolean;
    dataQualityFlags: {
      allRatingsIdentical: boolean;
      moreThanHalfHaventTried: boolean;
      totalRatingsSubmitted: number;
      totalHaventTried: number;
      lowExposureDimensions: string[];
      notes: string[];
    };
  };
  fieldClusters: {
    rankedClusters: Array<{
      code: string;
      name: string;
      fieldScore: number;
      experienceCount: number;
      dislikePoints: number;
      evidenceLabel: string;
      disliked: boolean;
    }>;
    lowOverallExposure: boolean;
    openToAllFields: boolean;
  };
  aptitude: {
    totalScore: number;
    maxTotalScore: number;
    categories: Record<string, {
      area: string;
      score: number;
      maxScore: number;
      band: string;
      supportiveMessage: string;
    }>;
    disclaimer: string;
  };
  workPreferences: {
    selectedValues: string[];
    selectedValueLabels: string[];
    workSetting: string | null;
    workSettingLabel: string | null;
    trainingHorizon: string | null;
    trainingHorizonLabel: string | null;
    isTrainingUndecided: boolean;
  };
  recommendations: Array<{
    careerId: string;
    careerName: string;
    primaryCluster: string;
    primaryClusterName: string;
    secondaryClusters?: string[];
    secondaryClusterNames?: string[];
    secondaryCluster?: string;
    secondaryClusterName?: string;
    confidenceLabel: 'High' | 'Moderate' | 'Exploratory' | 'Insufficient evidence';
    metadataReviewStatus?: 'PROTOTYPE_ACTIVE' | 'PENDING_EXPERT_REVIEW' | 'EXPERT_APPROVED';
    hasUnverifiedSources?: boolean;
    explanation: string;
    matchingEvidence: string[];
    evidenceBreakdown?: {
      positiveInterestEvidence: string[];
      negativeInterestEvidence: string[];
      riasecAlignment: string;
      aptitudeRelevance: string;
      academicEligibility: string;
      trainingCompatibility: string;
      missingInformation: string[];
    };
    skillsToDevelop: string[];
    academicPrerequisites: string[];
    alternativePathways: string[];
    typicalTrainingDuration: string;
    trainingHorizonNote?: string;
    eligibilityNote: string;
    jurisdictionContext: string;
    summary: string;
  }>;
  limitations: string;
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAuthToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function startOrResumeCca30Attempt(
  forceNew = false
): Promise<{ attempt: Cca30AttemptRecord; questions: PublicCca30Question[]; resumed: boolean }> {
  const res = await fetch('/api/cca30/attempts', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ forceNew }),
  });
  if (res.status === 401) throw new Error('AUTH_REQUIRED');
  if (!res.ok) throw new Error(`Failed to start CCA30 attempt (HTTP ${res.status})`);
  return res.json();
}

export interface Cca30AttemptSummary {
  _id: string;
  status: 'in_progress' | 'submitted' | 'scored';
  assessmentVersion: string;
  questionBankVersion: string;
  scoringAlgorithmVersion?: string | null;
  answeredCount: number;
  startedAt: string;
  submittedAt?: string | null;
  updatedAt: string;
  topThreeCode?: string | null;
  topRecommendations: Array<{
    careerId: string;
    careerName: string;
    confidenceLabel: string;
  }>;
}

export async function fetchCca30Attempts(): Promise<Cca30AttemptSummary[]> {
  if (!getAuthToken()) return [];
  const res = await fetch('/api/cca30/attempts', {
    headers: authHeaders(),
  });
  if (res.status === 401) throw new Error('AUTH_REQUIRED');
  if (!res.ok) throw new Error(`Failed to fetch CCA30 history (HTTP ${res.status})`);
  const data = (await res.json()) as { attempts?: Cca30AttemptSummary[] };
  return data.attempts ?? [];
}

export async function fetchLatestCca30Attempt(): Promise<{
  attempt: Cca30AttemptRecord;
  questions: PublicCca30Question[];
} | null> {
  if (!getAuthToken()) return null;
  const res = await fetch('/api/cca30/attempts/latest', {
    headers: authHeaders(),
  });
  if (res.status === 404) return null;
  if (res.status === 401) throw new Error('AUTH_REQUIRED');
  if (!res.ok) throw new Error(`Failed to fetch latest CCA30 attempt (HTTP ${res.status})`);
  return res.json();
}

export async function saveCca30Progress(
  attemptId: string,
  payload: { profileIntake?: ProfileIntake; responses?: Cca30ResponseItem[] }
): Promise<{ attempt: Cca30AttemptRecord }> {
  const res = await fetch(`/api/cca30/attempts/${encodeURIComponent(attemptId)}/responses`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (res.status === 401) throw new Error('AUTH_REQUIRED');
  if (!res.ok) throw new Error(`Failed to save progress (HTTP ${res.status})`);
  return res.json();
}

export async function submitCca30Attempt(
  attemptId: string,
  payload: { profileIntake: ProfileIntake; responses: Cca30ResponseItem[] }
): Promise<{ attempt: Cca30AttemptRecord; results: Cca30ScoredResult }> {
  const res = await fetch(`/api/cca30/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (res.status === 401) throw new Error('AUTH_REQUIRED');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to submit CCA30 (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchCca30Results(
  attemptId: string
): Promise<{ attemptId: string; results: Cca30ScoredResult; profileIntake?: ProfileIntake }> {
  const res = await fetch(`/api/cca30/attempts/${encodeURIComponent(attemptId)}/results`, {
    headers: authHeaders(),
  });
  if (res.status === 401) throw new Error('Please sign in to view your CCA30 results.');
  if (!res.ok) throw new Error(`Failed to fetch CCA30 results (HTTP ${res.status})`);
  return res.json();
}
