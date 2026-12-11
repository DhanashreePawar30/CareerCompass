import { z } from 'zod';
import { CustomDimensionScoresSchema } from './customAssessmentContract.js';

/**
 * Separated Career Profile, Career Archetype, and Career Matching contracts.
 * FIRO-B interpersonal scores are intentionally excluded from direct archetype assignment.
 */
export const CareerClusterIdSchema = z.enum([
  'data-analytics',
  'technology-software',
  'design-creative',
  'management-strategy',
  'ai-ml',
]);

export type CareerClusterId = z.infer<typeof CareerClusterIdSchema>;

export const AcademicSummarySchema = z.object({
  educationLevel: z.string().default(''),
  courseStream: z.string().default(''),
  keySubjects: z.string().default(''),
  gradePercentage: z.string().default(''),
});

export const CareerProfileInputSchema = z.object({
  studentRef: z.string().min(1),
  profileVersion: z.string().default('v1'),
  customScores: CustomDimensionScoresSchema,
  academic: AcademicSummarySchema,
  skills: z.array(z.string()).default([]),
});

export type CareerProfileInput = z.infer<typeof CareerProfileInputSchema>;

export const CareerArchetypeOutputSchema = z.object({
  archetypeId: z.string().min(1),
  title: z.string().min(1),
  confidenceScore: z.number().min(0).max(100),
  derivedFrom: z.literal('career_profile_without_firo_b'),
});

export type CareerArchetypeOutput = z.infer<typeof CareerArchetypeOutputSchema>;

export const CareerMatchResultItemSchema = z.object({
  careerId: z.string().min(1),
  careerTitle: z.string().min(1),
  clusterId: CareerClusterIdSchema,
  matchingScore: z.number().min(0).max(100),
  matchingReasons: z.array(z.string()),
  relevantStrengths: z.array(z.string()),
  skillGaps: z.array(z.string()),
});

export type CareerMatchResultItem = z.infer<typeof CareerMatchResultItemSchema>;
