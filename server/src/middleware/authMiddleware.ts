import { Request, Response, NextFunction } from 'express';
import { verifyAuthToken } from '../services/auth/authService.js';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

/**
 * Verifies Bearer JWT token and attaches `req.authUser`.
 * Never trusts `X-User-Email` or request body fields for identity.
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }

  req.authUser = {
    userId: payload.sub,
    email: payload.email.toLowerCase(),
    role: payload.role,
  };
  next();
}
