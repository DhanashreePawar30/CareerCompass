import { z } from 'zod';
import {
  CCA30_V2_QUESTIONS,
  Cca30Question,
  RatingValue,
} from '../../data/cca30/v2/questions.js';

export const EducationStageSchema = z.enum([
  'CLASS_9_10',
  'CLASS_11_12',
  'UNDERGRADUATE',
  'POSTGRADUATE',
  'OTHER',
]);

export const ProfileIntakeSchema = z.object({
  educationStage: EducationStageSchema,
  streamOrMainSubjects: z.string().trim().min(1, 'Stream or main subjects is required'),
  bestSubjects: z.tuple([
    z.string().trim().min(1, 'First best subject is required'),
    z.string().trim().min(1, 'Second best subject is required'),
  ]),
});

export type ProfileIntake = z.infer<typeof ProfileIntakeSchema>;

export const RatingValueSchema = z.enum([
  'LIKE_A_LOT',
  'ITS_OKAY',
  'NOT_FOR_ME',
  'HAVENT_TRIED',
]);

export const Cca30V2ResponsePayloadSchema = z.discriminatedUnion('format', [
  z.object({
    questionId: z.string().min(1),
    format: z.literal('single_choice'),
    selectedOptionId: z.string().min(1),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('aptitude_mcq'),
    selectedOptionId: z.string().min(1),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('select_two'),
    selectedOptionIds: z.tuple([z.string().min(1), z.string().min(1)]),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('select_all_with_exclusive'),
    selectedOptionIds: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('select_up_to_two_with_exclusive'),
    selectedOptionIds: z.array(z.string().min(1)).min(1).max(2),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('rating_grid_6'),
    ratings: z.record(z.string().min(1), RatingValueSchema),
  }),
]);

export type Cca30V2ResponseItem = z.infer<typeof Cca30V2ResponsePayloadSchema>;

/**
 * Partial-save payload schema: allows 1 or 2 optionIds on `select_two` while in progress
 * so picking the 1st of 2 options survives browser refresh without violating submit rules.
 */
export const Cca30V2PartialResponsePayloadSchema = z.discriminatedUnion('format', [
  z.object({
    questionId: z.string().min(1),
    format: z.literal('single_choice'),
    selectedOptionId: z.string().min(1),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('aptitude_mcq'),
    selectedOptionId: z.string().min(1),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('select_two'),
    selectedOptionIds: z.array(z.string().min(1)).min(1).max(2),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('select_all_with_exclusive'),
    selectedOptionIds: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('select_up_to_two_with_exclusive'),
    selectedOptionIds: z.array(z.string().min(1)).min(1).max(2),
  }),
  z.object({
    questionId: z.string().min(1),
    format: z.literal('rating_grid_6'),
    ratings: z.record(z.string().min(1), RatingValueSchema),
  }),
]);

export type Cca30V2PartialResponseItem = z.infer<typeof Cca30V2PartialResponsePayloadSchema>;

export type Cca30V2ResponseMap = Record<string, Cca30V2ResponseItem>;

const QUESTION_BY_ID = new Map<string, Cca30Question>(
  CCA30_V2_QUESTIONS.map((q) => [q.questionId, q])
);

export function validateSingleCca30Response(
  item: Cca30V2ResponseItem | Cca30V2PartialResponseItem,
  requireCompleteGrid = true
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const question = QUESTION_BY_ID.get(item.questionId);
  if (!question) {
    return { valid: false, errors: [`Unknown questionId: ${item.questionId}`] };
  }
  if (item.format !== question.format) {
    return {
      valid: false,
      errors: [`Format mismatch for ${item.questionId}: expected ${question.format}, got ${item.format}`],
    };
  }

  if (item.format === 'single_choice' || item.format === 'aptitude_mcq') {
    const validIds = new Set((question.options ?? []).map((o) => o.optionId));
    if (!validIds.has(item.selectedOptionId)) {
      errors.push(`Invalid optionId "${item.selectedOptionId}" for ${item.questionId}`);
    }
  } else if (item.format === 'select_two') {
    const validIds = new Set((question.options ?? []).map((o) => o.optionId));
    if (requireCompleteGrid) {
      if (item.selectedOptionIds.length !== 2) {
        errors.push(`${item.questionId} requires exactly two options`);
      } else if (item.selectedOptionIds[0] === item.selectedOptionIds[1]) {
        errors.push(`${item.questionId} requires two distinct options`);
      }
    } else if (new Set(item.selectedOptionIds).size !== item.selectedOptionIds.length) {
      errors.push(`${item.questionId} contains duplicate options`);
    }
    for (const id of item.selectedOptionIds) {
      if (!validIds.has(id)) {
        errors.push(`${item.questionId} contains an invalid optionId`);
      }
    }
  } else if (item.format === 'select_all_with_exclusive' || item.format === 'select_up_to_two_with_exclusive') {
    const options = question.options ?? [];
    const validIds = new Set(options.map((o) => o.optionId));
    const exclusiveIds = new Set(options.filter((o) => o.isExclusive).map((o) => o.optionId));
    const unique = new Set(item.selectedOptionIds);
    if (unique.size !== item.selectedOptionIds.length) {
      errors.push(`${item.questionId} contains duplicate optionIds`);
    }
    for (const id of unique) {
      if (!validIds.has(id)) {
        errors.push(`Invalid optionId "${id}" for ${item.questionId}`);
      }
    }
    const hasExclusive = [...unique].some((id) => exclusiveIds.has(id));
    if (hasExclusive && unique.size > 1) {
      errors.push(`${item.questionId} exclusive "None" option cannot be combined with other selections`);
    }
  } else if (item.format === 'rating_grid_6') {
    const activities = question.activities ?? [];
    const validActivityIds = new Set(activities.map((a) => a.activityId));
    for (const actId of Object.keys(item.ratings)) {
      if (!validActivityIds.has(actId)) {
        errors.push(`Invalid activityId "${actId}" for ${item.questionId}`);
      }
    }
    if (requireCompleteGrid) {
      for (const act of activities) {
        if (!(act.activityId in item.ratings)) {
          errors.push(`Missing rating for activity ${act.activityId} in ${item.questionId}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates partial (save-progress) or complete (submit) CCA30 v2 responses.
 * Note: On submit, Section C (aptitude Q18–Q27) may optionally be left unanswered
 * (scored as 0 per spec) if `allowUnansweredAptitude` is true, OR required by default in UI.
 */
export function validateCca30Responses(
  responses: Array<Cca30V2ResponseItem | Cca30V2PartialResponseItem>,
  options: { requireAllQuestions?: boolean; allowUnansweredAptitude?: boolean } = {}
): { valid: boolean; errors: string[] } {
  const { requireAllQuestions = true, allowUnansweredAptitude = false } = options;
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const item of responses) {
    if (seen.has(item.questionId)) {
      errors.push(`Duplicate response entry for ${item.questionId}`);
      continue;
    }
    seen.add(item.questionId);
    const res = validateSingleCca30Response(item, requireAllQuestions);
    errors.push(...res.errors);
  }

  if (requireAllQuestions) {
    for (const q of CCA30_V2_QUESTIONS) {
      if (!seen.has(q.questionId)) {
        if (allowUnansweredAptitude && q.section === 'C') continue;
        errors.push(`Missing required response for ${q.questionId}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function indexResponsesByQuestionId(responses: Cca30V2ResponseItem[]): Cca30V2ResponseMap {
  const map: Cca30V2ResponseMap = {};
  for (const r of responses) {
    map[r.questionId] = r;
  }
  return map;
}

export function getRatingMap(item: Cca30V2ResponseItem | undefined): Record<string, RatingValue> {
  if (!item || item.format !== 'rating_grid_6') return {};
  return item.ratings;
}
