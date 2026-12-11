import { Router, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  AssessmentSession,
  StudentProfile,
  FiroBScore,
  TraitScore,
  UserArchetypeResult,
  UserCareerRecommendation,
  EducationLevel,
} from '../models/index.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use((_req: Request, res: Response, next: NextFunction) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ error: 'Database unavailable' });
    return;
  }
  next();
});

// Require verified JWT authentication for all legacy assessment endpoints
router.use(requireAuth);

const ObjectIdStringSchema = z.string().refine((v) => mongoose.isValidObjectId(v), {
  message: 'Invalid ObjectId format',
});

const LegacyProfileSchema = z.object({
  sessionId: ObjectIdStringSchema.optional(),
  fullName: z.string().trim().min(1),
  phone: z.string().nullable().optional(),
  age: z.number().int().min(5).max(120).nullable().optional(),
  gender: z.string().nullable().optional(),
  educationLevel: z.enum(EducationLevel),
  courseStream: z.string().trim().min(1),
  keySubjects: z.string().nullable().optional(),
  gradePercentageOrCgpa: z.string().nullable().optional(),
});

const LegacyFiroBScoresSchema = z.object({
  sessionId: ObjectIdStringSchema,
  eiScore: z.number(),
  wiScore: z.number(),
  ecScore: z.number(),
  wcScore: z.number(),
  eaScore: z.number(),
  waScore: z.number(),
});

const LegacyTraitScoresSchema = z.object({
  sessionId: ObjectIdStringSchema,
  analytical: z.number(),
  technical: z.number(),
  creative: z.number(),
  leadership: z.number(),
  people: z.number(),
});

const LegacyArchetypeSchema = z.object({
  sessionId: ObjectIdStringSchema,
  archetypeId: ObjectIdStringSchema,
  confidenceScore: z.number().optional(),
});

const LegacyRecommendationsSchema = z.object({
  sessionId: ObjectIdStringSchema,
  recommendations: z.array(
    z.object({
      careerId: ObjectIdStringSchema,
      rankOrder: z.number().int().min(1),
      matchScore: z.number(),
      whyMatchReasons: z.array(z.string()),
    })
  ),
});

async function loadOwnedSession(
  sessionId: string,
  authUserId: string,
  res: Response
): Promise<InstanceType<typeof AssessmentSession> | null> {
  if (!mongoose.isValidObjectId(sessionId)) {
    res.status(400).json({ error: 'Invalid sessionId format' });
    return null;
  }

  const session = await AssessmentSession.findById(sessionId);
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return null;
  }

  if (!session.userId || String(session.userId) !== authUserId) {
    res.status(403).json({ error: 'Access denied' });
    return null;
  }

  return session;
}

// ──────────────────────────────────────────
// POST /api/assessment/session — Create new assessment session for authenticated user
// ──────────────────────────────────────────
router.post('/session', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    // Never trust req.body.userId; always bind session ownership to verified JWT userId
    const session = await AssessmentSession.create({
      sessionToken: randomUUID(),
      userId: req.authUser!.userId,
      status: 'in_progress',
    });
    res.status(201).json(session);
  } catch (error) {
    console.error('[Assessment Route] Error creating session:', error);
    res.status(500).json({ error: 'Failed to create assessment session' });
  }
});

// ──────────────────────────────────────────
// GET /api/assessment/session/:token — Get owned session by token
// ──────────────────────────────────────────
router.get('/session/:token', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const session = await AssessmentSession.findOne({ sessionToken: req.params.token });
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    if (!session.userId || String(session.userId) !== req.authUser!.userId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    res.json(session);
  } catch (error) {
    console.error('[Assessment Route] Error fetching session:', error);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// ──────────────────────────────────────────
// POST /api/assessment/profile — Save student profile for authenticated user
// ──────────────────────────────────────────
router.post('/profile', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = LegacyProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile payload', details: parsed.error.flatten() });
    return;
  }

  try {
    if (parsed.data.sessionId) {
      const owned = await loadOwnedSession(parsed.data.sessionId, req.authUser!.userId, res);
      if (!owned) return;
    }

    const profile = await StudentProfile.findOneAndUpdate(
      { userId: req.authUser!.userId },
      { $set: { ...parsed.data, userId: req.authUser!.userId } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    res.status(201).json(profile);
  } catch (error) {
    console.error('[Assessment Route] Error saving profile:', error);
    res.status(500).json({ error: 'Failed to save student profile' });
  }
});

// ──────────────────────────────────────────
// POST /api/assessment/firo-b/scores — Save FIRO-B scores for owned session
// ──────────────────────────────────────────
router.post('/firo-b/scores', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = LegacyFiroBScoresSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid FIRO-B score payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const { sessionId, eiScore, wiScore, ecScore, wcScore, eaScore, waScore } = parsed.data;
    const owned = await loadOwnedSession(sessionId, req.authUser!.userId, res);
    if (!owned) return;

    const scores = await FiroBScore.findOneAndUpdate(
      { sessionId },
      { eiScore, wiScore, ecScore, wcScore, eaScore, waScore, calculatedAt: new Date() },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    await AssessmentSession.findByIdAndUpdate(sessionId, { isFiroBComplete: true });
    res.status(201).json(scores);
  } catch (error) {
    console.error('[Assessment Route] Error saving FIRO-B scores:', error);
    res.status(500).json({ error: 'Failed to save FIRO-B scores' });
  }
});

// ──────────────────────────────────────────
// POST /api/assessment/trait-scores — Save cognitive trait scores for owned session
// ──────────────────────────────────────────
router.post('/trait-scores', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = LegacyTraitScoresSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trait score payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const { sessionId, analytical, technical, creative, leadership, people } = parsed.data;
    const owned = await loadOwnedSession(sessionId, req.authUser!.userId, res);
    if (!owned) return;

    const scores = await TraitScore.findOneAndUpdate(
      { sessionId },
      { analytical, technical, creative, leadership, people, calculatedAt: new Date() },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    await AssessmentSession.findByIdAndUpdate(sessionId, { isCustomComplete: true });
    res.status(201).json(scores);
  } catch (error) {
    console.error('[Assessment Route] Error saving trait scores:', error);
    res.status(500).json({ error: 'Failed to save trait scores' });
  }
});

// ──────────────────────────────────────────
// POST /api/assessment/archetype — Save archetype result for owned session
// ──────────────────────────────────────────
router.post('/archetype', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = LegacyArchetypeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid archetype payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const owned = await loadOwnedSession(parsed.data.sessionId, req.authUser!.userId, res);
    if (!owned) return;

    const result = await UserArchetypeResult.findOneAndUpdate(
      { sessionId: parsed.data.sessionId },
      parsed.data,
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    res.status(201).json(result);
  } catch (error) {
    console.error('[Assessment Route] Error saving archetype:', error);
    res.status(500).json({ error: 'Failed to save archetype result' });
  }
});

// ──────────────────────────────────────────
// POST /api/assessment/recommendations — Save career recommendations for owned session
// ──────────────────────────────────────────
router.post('/recommendations', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = LegacyRecommendationsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid recommendations payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const { sessionId, recommendations } = parsed.data;
    const owned = await loadOwnedSession(sessionId, req.authUser!.userId, res);
    if (!owned) return;

    const sessionObjectId = new mongoose.Types.ObjectId(sessionId);
    const ops = recommendations.map((rec) => {
      const careerObjectId = new mongoose.Types.ObjectId(rec.careerId);
      return {
        updateOne: {
          filter: { sessionId: sessionObjectId, careerId: careerObjectId },
          update: {
            $set: {
              ...rec,
              sessionId: sessionObjectId,
              careerId: careerObjectId,
            },
          },
          upsert: true,
        },
      };
    });
    if (ops.length > 0) {
      await UserCareerRecommendation.bulkWrite(ops);
    }

    await AssessmentSession.findByIdAndUpdate(sessionId, {
      status: 'completed',
      completedAt: new Date(),
    });

    res.status(201).json({ message: 'Recommendations saved', count: recommendations.length });
  } catch (error) {
    console.error('[Assessment Route] Error saving recommendations:', error);
    res.status(500).json({ error: 'Failed to save recommendations' });
  }
});

// ──────────────────────────────────────────
// GET /api/assessment/results/:sessionId — Get full assessment results for owned session
// ──────────────────────────────────────────
router.get('/results/:sessionId', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const sessionId = String(req.params.sessionId);
    const session = await loadOwnedSession(sessionId, req.authUser!.userId, res);
    if (!session) return;

    const [firoBScores, traitScores, archetype, recommendations] = await Promise.all([
      FiroBScore.findOne({ sessionId }),
      TraitScore.findOne({ sessionId }),
      UserArchetypeResult.findOne({ sessionId }).populate('archetypeId'),
      UserCareerRecommendation.find({ sessionId }).sort({ matchScore: -1 }),
    ]);

    res.json({
      session,
      firoBScores,
      traitScores,
      archetype,
      recommendations,
    });
  } catch (error) {
    console.error('[Assessment Route] Error fetching results:', error);
    res.status(500).json({ error: 'Failed to fetch assessment results' });
  }
});

export default router;
