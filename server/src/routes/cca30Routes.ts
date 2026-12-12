import { Router, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { CCA30_V2_VERSION, getPublicCca30Questions } from '../data/cca30/v2/questions.js';
import { CustomAssessmentAttempt } from '../models/index.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  Cca30V2PartialResponseItem,
  Cca30V2PartialResponsePayloadSchema,
  Cca30V2ResponseItem,
  Cca30V2ResponsePayloadSchema,
  ProfileIntakeSchema,
  validateCca30Responses,
} from '../services/cca30/cca30ValidationService.js';
import {
  CCA30_SCORING_ALGORITHM_VERSION,
  scoreCca30Attempt,
} from '../services/cca30/cca30ScoringService.js';

const router = Router();

const startAttemptLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'cca30_start',
});

const saveResponsesLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 120,
  keyPrefix: 'cca30_save',
});

const submitAttemptLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  keyPrefix: 'cca30_submit',
});

router.use((_req: Request, res: Response, next: NextFunction) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ error: 'Database unavailable' });
    return;
  }
  next();
});

function validateObjectIdParam(req: Request, res: Response, next: NextFunction): void {
  const { attemptId } = req.params;
  if (!attemptId || !mongoose.isValidObjectId(attemptId)) {
    res.status(400).json({ error: 'Invalid attemptId format' });
    return;
  }
  next();
}

/**
 * GET /api/cca30/questions
 * Public participant-safe CCA30 v2 questions (strips aptitude correctOptionId and scoring codes).
 */
router.get('/questions', (req: Request, res: Response) => {
  const seed = typeof req.query.seed === 'string' && req.query.seed.trim()
    ? req.query.seed.trim()
    : undefined;
  res.json({
    questionBankVersion: CCA30_V2_VERSION,
    questions: getPublicCca30Questions(seed),
  });
});

const StartAttemptSchema = z.object({
  forceNew: z.boolean().optional().default(false),
});

/**
 * POST /api/cca30/attempts
 * Starts a new CCA30_V2 attempt or resumes an existing in_progress attempt for the authenticated student.
 */
router.post('/attempts', requireAuth, startAttemptLimiter, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = StartAttemptSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid attempt start payload', details: parsed.error.flatten() });
    return;
  }

  const studentRef = req.authUser!.email;
  const { forceNew } = parsed.data;

  try {
    if (!forceNew) {
      const existing = await CustomAssessmentAttempt.findOne({
        studentRef,
        assessmentVersion: CCA30_V2_VERSION,
        status: 'in_progress',
      })
        .sort({ updatedAt: -1 })
        .lean();
      if (existing) {
        res.status(200).json({
          attempt: existing,
          questions: getPublicCca30Questions(existing.shuffleSeed || String(existing._id)),
          resumed: true,
        });
        return;
      }

      const shuffleSeed = randomUUID();
      const attempt = await CustomAssessmentAttempt.findOneAndUpdate(
        { studentRef, assessmentVersion: CCA30_V2_VERSION, status: 'in_progress' },
        {
          $setOnInsert: {
            studentRef,
            assessmentVersion: CCA30_V2_VERSION,
            questionBankVersion: CCA30_V2_VERSION,
            shuffleSeed,
            status: 'in_progress',
            rawResponses: {},
            results: null,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      ).lean();

      res.status(201).json({
        attempt,
        questions: getPublicCca30Questions(attempt?.shuffleSeed || shuffleSeed),
        resumed: false,
      });
      return;
    }

    await CustomAssessmentAttempt.updateMany(
      { studentRef, assessmentVersion: CCA30_V2_VERSION, status: 'in_progress' },
      { $set: { status: 'submitted' } }
    );

    const shuffleSeed = randomUUID();
    const attempt = await CustomAssessmentAttempt.create({
      studentRef,
      assessmentVersion: CCA30_V2_VERSION,
      questionBankVersion: CCA30_V2_VERSION,
      shuffleSeed,
      status: 'in_progress',
      rawResponses: {},
      results: null,
    });

    res.status(201).json({
      attempt: attempt.toObject(),
      questions: getPublicCca30Questions(shuffleSeed),
      resumed: false,
    });
  } catch (error) {
    console.error('[CCA30 Route] Error starting attempt:', error);
    res.status(500).json({ error: 'Failed to start CCA30 attempt' });
  }
});

/**
 * GET /api/cca30/attempts
 * Returns all historical and in-progress CCA30 attempts for the authenticated student,
 * ordered most-recent first (no aptitude answer keys exposed).
 */
router.get('/attempts', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const studentRef = req.authUser!.email;
  try {
    const attempts = await CustomAssessmentAttempt.find({
      studentRef,
      assessmentVersion: CCA30_V2_VERSION,
    })
      .sort({ updatedAt: -1 })
      .lean();

    const summaries = attempts.map((a) => {
      const rawMap = (a.rawResponses || {}) as Record<string, unknown>;
      const scored = a.results as
        | {
            riasec?: { topThreeCode?: string };
            recommendations?: Array<{
              careerId: string;
              careerName: string;
              confidenceLabel: string;
            }>;
          }
        | null
        | undefined;
      return {
        _id: String(a._id),
        status: a.status,
        assessmentVersion: a.assessmentVersion,
        questionBankVersion: a.questionBankVersion,
        scoringAlgorithmVersion: a.scoringAlgorithmVersion ?? null,
        answeredCount: Object.keys(rawMap).length,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        updatedAt: (a as unknown as { updatedAt?: Date }).updatedAt ?? a.startedAt,
        topThreeCode: scored?.riasec?.topThreeCode ?? null,
        topRecommendations: (scored?.recommendations ?? []).slice(0, 3).map((r) => ({
          careerId: r.careerId,
          careerName: r.careerName,
          confidenceLabel: r.confidenceLabel,
        })),
      };
    });

    res.json({ attempts: summaries });
  } catch (error) {
    console.error('[CCA30 Route] Error listing attempts:', error);
    res.status(500).json({ error: 'Failed to fetch CCA30 attempt history' });
  }
});

/**
 * GET /api/cca30/attempts/latest
 * Returns the latest CCA30_V2 attempt for the authenticated student.
 */
router.get('/attempts/latest', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const studentRef = req.authUser!.email;
  try {
    const attempt = await CustomAssessmentAttempt.findOne({
      studentRef,
      assessmentVersion: CCA30_V2_VERSION,
    })
      .sort({ updatedAt: -1 })
      .lean();

    if (!attempt) {
      res.status(404).json({ error: 'No CCA30 v2 attempt found' });
      return;
    }

    res.json({
      attempt,
      questions: getPublicCca30Questions(attempt.shuffleSeed || String(attempt._id)),
    });
  } catch (error) {
    console.error('[CCA30 Route] Error fetching latest attempt:', error);
    res.status(500).json({ error: 'Failed to fetch latest attempt' });
  }
});

/**
 * GET /api/cca30/attempts/:attemptId
 */
router.get('/attempts/:attemptId', requireAuth, validateObjectIdParam, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const attempt = await CustomAssessmentAttempt.findById(req.params.attemptId).lean();
    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.studentRef !== req.authUser!.email) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    res.json({
      attempt,
      questions: getPublicCca30Questions(attempt.shuffleSeed || String(attempt._id)),
    });
  } catch (error) {
    console.error('[CCA30 Route] Error loading attempt:', error);
    res.status(500).json({ error: 'Failed to load attempt' });
  }
});

const SaveProgressSchema = z.object({
  profileIntake: ProfileIntakeSchema.optional(),
  responses: z.array(Cca30V2PartialResponsePayloadSchema).optional(),
});

/**
 * PUT /api/cca30/attempts/:attemptId/responses
 * Saves partial responses (including 1-of-2 select_two) and/or profile intake for an in-progress attempt.
 */
router.put('/attempts/:attemptId/responses', requireAuth, validateObjectIdParam, saveResponsesLimiter, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = SaveProgressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid response payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const attempt = await CustomAssessmentAttempt.findById(req.params.attemptId);
    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.studentRef !== req.authUser!.email) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    if (attempt.status === 'scored') {
      res.status(409).json({ error: 'Completed attempt cannot be modified' });
      return;
    }

    const mergedRaw: Record<string, Cca30V2PartialResponseItem> = {
      ...((attempt.rawResponses || {}) as Record<string, Cca30V2PartialResponseItem>),
    };

    if (parsed.data.responses) {
      const check = validateCca30Responses(parsed.data.responses, { requireAllQuestions: false });
      if (!check.valid) {
        res.status(400).json({ error: 'Invalid CCA30 response items', details: check.errors });
        return;
      }
      for (const item of parsed.data.responses) {
        mergedRaw[item.questionId] = item;
      }
    }

    attempt.rawResponses = mergedRaw;
    attempt.markModified('rawResponses');
    if (parsed.data.profileIntake) {
      attempt.profileIntake = parsed.data.profileIntake;
      attempt.markModified('profileIntake');
    }
    await attempt.save();

    res.json({ attempt: attempt.toObject() });
  } catch (error) {
    console.error('[CCA30 Route] Error saving responses:', error);
    res.status(500).json({ error: 'Failed to save responses' });
  }
});

const SubmitAttemptSchema = z.object({
  profileIntake: ProfileIntakeSchema,
  responses: z.array(Cca30V2ResponsePayloadSchema),
});

/**
 * POST /api/cca30/attempts/:attemptId/submit
 * Validates all 30 responses + profile intake, computes deterministic scores and
 * explainable career recommendations, and persists them separately from raw answers.
 */
router.post('/attempts/:attemptId/submit', requireAuth, validateObjectIdParam, submitAttemptLimiter, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = SubmitAttemptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid submission payload', details: parsed.error.flatten() });
    return;
  }

  const validation = validateCca30Responses(parsed.data.responses, {
    requireAllQuestions: true,
    allowUnansweredAptitude: false,
  });
  if (!validation.valid) {
    res.status(400).json({ error: 'Incomplete or invalid CCA30 responses', details: validation.errors });
    return;
  }

  try {
    const attempt = await CustomAssessmentAttempt.findById(req.params.attemptId);
    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.studentRef !== req.authUser!.email) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    if (attempt.status === 'scored' && attempt.results) {
      res.status(409).json({
        error: 'Attempt has already been submitted and scored',
        attempt: attempt.toObject(),
        results: attempt.results,
      });
      return;
    }

    const rawMap: Record<string, Cca30V2ResponseItem> = {};
    for (const r of parsed.data.responses) {
      rawMap[r.questionId] = r;
    }

    const results = scoreCca30Attempt({
      responses: parsed.data.responses,
      profileIntake: parsed.data.profileIntake,
    });

    attempt.profileIntake = parsed.data.profileIntake;
    attempt.rawResponses = rawMap;
    attempt.results = results as unknown as Record<string, unknown>;
    attempt.scoringAlgorithmVersion = CCA30_SCORING_ALGORITHM_VERSION;
    attempt.status = 'scored';
    attempt.submittedAt = new Date();
    await attempt.save();

    res.status(200).json({
      attempt: attempt.toObject(),
      results,
    });
  } catch (error) {
    console.error('[CCA30 Route] Error submitting attempt:', error);
    res.status(500).json({ error: 'Failed to submit CCA30 attempt' });
  }
});

/**
 * GET /api/cca30/attempts/:attemptId/results
 */
router.get('/attempts/:attemptId/results', requireAuth, validateObjectIdParam, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const attempt = await CustomAssessmentAttempt.findById(req.params.attemptId).lean();
    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.studentRef !== req.authUser!.email) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    if (attempt.status !== 'scored' || !attempt.results) {
      res.status(409).json({ error: 'Attempt has not been scored yet' });
      return;
    }
    res.json({
      attemptId: attempt._id,
      studentRef: attempt.studentRef,
      questionBankVersion: attempt.questionBankVersion,
      scoringAlgorithmVersion: attempt.scoringAlgorithmVersion,
      profileIntake: attempt.profileIntake,
      submittedAt: attempt.submittedAt,
      results: attempt.results,
    });
  } catch (error) {
    console.error('[CCA30 Route] Error fetching results:', error);
    res.status(500).json({ error: 'Failed to fetch CCA30 results' });
  }
});

export default router;
