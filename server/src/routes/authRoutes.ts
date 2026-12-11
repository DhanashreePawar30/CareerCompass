import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { User } from '../models/index.js';
import { hashPassword, signAuthToken, verifyPassword } from '../services/auth/authService.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  keyPrefix: 'auth',
});

router.use((_req: Request, res: Response, next: NextFunction) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ error: 'Database unavailable' });
    return;
  }
  next();
});

const RegisterSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required'),
});

/**
 * POST /api/auth/register
 * Creates a User with scrypt passwordHash and returns a signed JWT.
 */
router.post('/register', authRateLimiter, async (req: Request, res: Response): Promise<void> => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration details', details: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;
  try {
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const user = await User.create({
      email,
      passwordHash: hashPassword(password),
      authProvider: 'local',
      role: 'student',
    });

    const token = signAuthToken({
      userId: String(user._id),
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      token,
      user: { id: String(user._id), email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('[Auth Route] Registration error:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

/**
 * POST /api/auth/login
 * Verifies email and password against User.passwordHash and returns a signed JWT.
 */
router.post('/login', authRateLimiter, async (req: Request, res: Response): Promise<void> => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid login credentials', details: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;
  try {
    const user = await User.findOne({ email });
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signAuthToken({
      userId: String(user._id),
      email: user.email,
      role: user.role,
    });

    res.json({
      token,
      user: { id: String(user._id), email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('[Auth Route] Login error:', error);
    res.status(500).json({ error: 'Failed to sign in' });
  }
});

/**
 * GET /api/auth/me
 * Returns the authenticated user's identity from the verified JWT.
 */
router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  res.json({ user: req.authUser });
});

export default router;
