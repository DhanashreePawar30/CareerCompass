import { FiroBDerivedMetrics, FiroBReportContract, FiroBSixScores, ReleaseMode } from '../../schemas/firoBContract.js';
import { getGeminiModel as getConfiguredGeminiModel, isGeminiConfigured as checkGeminiConfigured } from './geminiClient.js';

/**
 * Provider boundary for the upcoming Gemini FIRO-B 10-section report service.
 * Note: Disabled by default while rules.json remains SYNTHETIC_PROTOTYPE_ONLY / UNVERIFIED.
 */
export interface GeminiReportInput {
  participantRef: string;
  scores: FiroBSixScores;
  derivedMetrics: FiroBDerivedMetrics;
  permittedRuleIds: string[];
  permittedRuleSummaries: Array<{
    rule_id: string;
    rule_layer: string;
    dimension: string;
    profile_label: string;
    behavioral_description: string;
    strengths: string;
    areas_for_improvement: string;
  }>;
  releaseMode: ReleaseMode;
  consentedStudentContext?: {
    educationLevel?: string;
    courseStream?: string;
    goals?: string;
  };
}

export interface GeminiReportResult {
  report: FiroBReportContract;
  source: 'gemini' | 'deterministic_prototype_fallback';
  modelId: string;
  validationPassed: boolean;
  validationErrors: string[];
}

export interface IGeminiReportService {
  isConfigured(): boolean;
  getModel(): string;
  generateReport(input: GeminiReportInput): Promise<GeminiReportResult>;
}

export const isGeminiConfigured = checkGeminiConfigured;
export const getGeminiModel = getConfiguredGeminiModel;
