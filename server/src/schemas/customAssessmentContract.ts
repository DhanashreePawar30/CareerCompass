import { z } from 'zod';

/**
 * Contract for the upcoming CareerCompass 30-question Custom Assessment (CCA30).
 * Authoritative structure (per CCA30.md):
 * - Career Interests: Q1–Q11 (11 questions: single_choice, select_two, most_least)
 * - Aptitude:         Q12–Q22 (11 questions: aptitude_mcq with server-only correctOptionId)
 * - Work Preferences: Q23–Q30 (8 questions: bipolar_4 on 1..4 scale)
 *
 * Status: Contract & persistence structure only (question bank, scoring & UI remain pending Phase 2).
 */
export const CCA30_SECTION_COUNTS = {
  career_interest: 11,
  aptitude: 11,
  work_preference: 8,
  total: 30,
} as const;

export const CustomDimensionSchema = z.enum([
  'career_interest',
  'aptitude',
  'work_preference',
]);

export type CustomDimension = z.infer<typeof CustomDimensionSchema>;

export const CustomResponseTypeSchema = z.enum([
  'single_choice',
  'select_two',
  'most_least',
  'aptitude_mcq',
  'bipolar_4',
]);

export type CustomResponseType = z.infer<typeof CustomResponseTypeSchema>;

export const CustomQuestionOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  scoreValue: z.number().optional(),
  dimensionTag: z.string().optional(),
});

const CustomQuestionBaseSchema = z.object({
  questionId: z.string().min(1),
  orderIndex: z.number().int().min(1).max(30),
  dimension: CustomDimensionSchema,
  questionText: z.string().min(1),
  responseType: CustomResponseTypeSchema,
  options: z.array(CustomQuestionOptionSchema).min(2),
  correctOptionId: z.string().min(1).optional(),
  reverseScored: z.boolean().default(false),
  weight: z.number().positive().default(1),
  assessmentVersion: z.string().min(1),
  isActive: z.boolean().default(true),
});

/**
 * Server-side question definition (includes correctOptionId for aptitude_mcq).
 * Never send correctOptionId directly to participants; use CustomPublicQuestionSchema.
 */
export const CustomQuestionDefinitionSchema = CustomQuestionBaseSchema.superRefine((q, ctx) => {
  const optionIds = new Set(q.options.map((o) => o.id));
  if (optionIds.size !== q.options.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Duplicate option IDs in question ${q.questionId}`,
      path: ['options'],
    });
  }
  if (q.responseType === 'aptitude_mcq') {
    if (q.options.length !== 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Aptitude MCQ ${q.questionId} must have exactly 4 options`,
        path: ['options'],
      });
    }
    if (!q.correctOptionId || !optionIds.has(q.correctOptionId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Aptitude MCQ ${q.questionId} must specify a valid correctOptionId present in options`,
        path: ['correctOptionId'],
      });
    }
  }
  if (q.responseType === 'bipolar_4' && q.options.length !== 4) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Work Preference bipolar_4 question ${q.questionId} must have 4 scale options (1..4)`,
      path: ['options'],
    });
  }
});

export type CustomQuestionDefinition = z.infer<typeof CustomQuestionDefinitionSchema>;

/** Participant-facing question schema (correctOptionId stripped). */
export const CustomPublicQuestionSchema = CustomQuestionBaseSchema.omit({
  correctOptionId: true,
});

export type CustomPublicQuestion = z.infer<typeof CustomPublicQuestionSchema>;

export function toPublicQuestion(question: CustomQuestionDefinition): CustomPublicQuestion {
  const { correctOptionId: _omitted, ...publicPart } = question;
  return publicPart;
}

/** Discriminated union of all five CCA30 response formats. */
export const SingleChoiceResponseSchema = z.object({
  questionId: z.string().min(1),
  responseType: z.literal('single_choice'),
  selectedOptionId: z.string().min(1),
  answeredAt: z.string().datetime().optional(),
});

export const SelectTwoResponseSchema = z.object({
  questionId: z.string().min(1),
  responseType: z.literal('select_two'),
  selectedOptionIds: z.tuple([z.string().min(1), z.string().min(1)]).refine(
    ([first, second]) => first !== second,
    { message: 'Select TWO requires two distinct option IDs' }
  ),
  answeredAt: z.string().datetime().optional(),
});

export const MostLeastResponseBaseSchema = z.object({
  questionId: z.string().min(1),
  responseType: z.literal('most_least'),
  mostOptionId: z.string().min(1),
  leastOptionId: z.string().min(1),
  answeredAt: z.string().datetime().optional(),
});

export const MostLeastResponseSchema = MostLeastResponseBaseSchema.refine(
  (r) => r.mostOptionId !== r.leastOptionId,
  { message: 'MOST and LEAST selections cannot be the same option', path: ['leastOptionId'] }
);

export const AptitudeMcqResponseSchema = z.object({
  questionId: z.string().min(1),
  responseType: z.literal('aptitude_mcq'),
  selectedOptionId: z.string().min(1),
  answeredAt: z.string().datetime().optional(),
});

export const Bipolar4ResponseSchema = z.object({
  questionId: z.string().min(1),
  responseType: z.literal('bipolar_4'),
  bipolarValue: z.number().int().min(1).max(4),
  answeredAt: z.string().datetime().optional(),
});

export const CustomResponseEntrySchema = z.discriminatedUnion('responseType', [
  SingleChoiceResponseSchema,
  SelectTwoResponseSchema,
  MostLeastResponseBaseSchema,
  AptitudeMcqResponseSchema,
  Bipolar4ResponseSchema,
]).superRefine((r, ctx) => {
  if (r.responseType === 'most_least' && r.mostOptionId === r.leastOptionId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'MOST and LEAST selections cannot be the same option',
      path: ['leastOptionId'],
    });
  }
});

export type CustomResponseEntry = z.infer<typeof CustomResponseEntrySchema>;

export const CustomAttemptStatusSchema = z.enum([
  'in_progress',
  'submitted',
  'scored',
]);

export const CustomDimensionScoresSchema = z.object({
  careerInterest: z.number().min(0).max(100),
  aptitude: z.number().min(0).max(100),
  workPreference: z.number().min(0).max(100),
  scoringMethod: z.literal('provisional_internal_v1'),
  isValidatedPsychometricInstrument: z.literal(false),
});

export type CustomDimensionScores = z.infer<typeof CustomDimensionScoresSchema>;

export const CustomAssessmentAttemptContractSchema = z.object({
  attemptId: z.string().min(1),
  studentRef: z.string().min(1),
  assessmentVersion: z.string().min(1),
  status: CustomAttemptStatusSchema,
  responses: z.array(CustomResponseEntrySchema),
  dimensionScores: CustomDimensionScoresSchema.nullable(),
  startedAt: z.string().datetime(),
  submittedAt: z.string().datetime().nullable(),
});

export type CustomAssessmentAttemptContract = z.infer<typeof CustomAssessmentAttemptContractSchema>;

/**
 * Validates a set of responses against question definitions (checks unknown IDs,
 * format mismatches, invalid option IDs, duplicates, and missing required questions).
 */
export function validateAttemptResponses(
  questions: CustomQuestionDefinition[],
  responses: CustomResponseEntry[],
  requireComplete = true
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const questionMap = new Map(questions.map((q) => [q.questionId, q]));
  const seenQuestions = new Set<string>();

  for (const response of responses) {
    if (seenQuestions.has(response.questionId)) {
      errors.push(`Duplicate response for question ${response.questionId}`);
      continue;
    }
    seenQuestions.add(response.questionId);

    const question = questionMap.get(response.questionId);
    if (!question) {
      errors.push(`Unknown questionId: ${response.questionId}`);
      continue;
    }
    if (response.responseType !== question.responseType) {
      errors.push(
        `Response format mismatch for ${response.questionId}: expected ${question.responseType}, got ${response.responseType}`
      );
      continue;
    }

    const optionIds = new Set(question.options.map((o) => o.id));
    if (response.responseType === 'single_choice' || response.responseType === 'aptitude_mcq') {
      if (!optionIds.has(response.selectedOptionId)) {
        errors.push(`Invalid optionId "${response.selectedOptionId}" for question ${response.questionId}`);
      }
    } else if (response.responseType === 'select_two') {
      for (const optId of response.selectedOptionIds) {
        if (!optionIds.has(optId)) {
          errors.push(`Invalid optionId "${optId}" for question ${response.questionId}`);
        }
      }
    } else if (response.responseType === 'most_least') {
      if (!optionIds.has(response.mostOptionId)) {
        errors.push(`Invalid mostOptionId "${response.mostOptionId}" for question ${response.questionId}`);
      }
      if (!optionIds.has(response.leastOptionId)) {
        errors.push(`Invalid leastOptionId "${response.leastOptionId}" for question ${response.questionId}`);
      }
    }
  }

  if (requireComplete) {
    for (const q of questions) {
      if (q.isActive && !seenQuestions.has(q.questionId)) {
        errors.push(`Missing required response for question ${q.questionId}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
