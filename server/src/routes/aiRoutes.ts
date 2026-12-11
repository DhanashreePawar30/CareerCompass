import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { requireFiroBReleasePolicy } from '../middleware/firobReleaseGuard.js';
import { FiroBSynthesisRequestSchema } from '../services/ai/firoBSchema.js';
import { synthesizeFiroB } from '../services/ai/firoBSynthesisService.js';

const router = Router();

const aiSynthesisLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'ai_firob_synthesis',
});

/**
 * POST /api/ai/firob-synthesis
 * Legacy custom 0–100 FIRO-B synthesis endpoint (server-side Gemini + deterministic fallback).
 * Secured with JWT auth, rate limiting, strict schema validation, and release-policy guard.
 */
router.post(
  '/firob-synthesis',
  requireAuth,
  aiSynthesisLimiter,
  requireFiroBReleasePolicy(),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const parsed = FiroBSynthesisRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid FIRO-B synthesis payload',
        details: parsed.error.flatten(),
      });
      return;
    }

    try {
      const synthesisResult = await synthesizeFiroB(parsed.data);
      res.status(200).json(synthesisResult);
    } catch (error) {
      console.error('[FIRO-B AI Route] Unexpected error:', error instanceof Error ? error.name : 'UnknownError');
      res.status(500).json({
        error: 'An error occurred while generating FIRO-B synthesis.',
        fallbackAvailable: true,
      });
    }
  }
);

export default router;
