import { Request, Response, NextFunction } from 'express';
import {
  ApprovalGateStatus,
  DEFAULT_APPROVAL_GATES,
  evaluateFiroBReleasePolicy,
  ReleasePolicyDecision,
} from '../services/firob/releasePolicyService.js';

export interface RequestWithFiroBPolicy extends Request {
  firoBReleaseDecision?: ReleasePolicyDecision;
}

/**
 * Reusable Express middleware for future FIRO-B 0..9 report-generation and download routes.
 * Enforces fail-closed SYNTHETIC_PROTOTYPE_ONLY governance: any request for PARTICIPANT_RELEASE
 * without all 5 verified approval gates is rejected with HTTP 403.
 *
 * Note: Legacy POST /api/ai/firob-synthesis (custom 0-100 synthesis) is intentionally separate
 * and untouched.
 */
export function requireFiroBReleasePolicy(
  gatesProvider: () => ApprovalGateStatus | unknown = () => DEFAULT_APPROVAL_GATES
) {
  return (req: RequestWithFiroBPolicy, res: Response, next: NextFunction): void => {
    const requestedMode = req.body?.releaseMode ?? req.query?.releaseMode ?? 'SYNTHETIC_PROTOTYPE';
    const decision = evaluateFiroBReleasePolicy(requestedMode, gatesProvider());

    if (!decision.allowed) {
      res.status(403).json({
        error: 'FIRO-B participant release is blocked pending required approvals.',
        code: 'FIRO_B_PARTICIPANT_RELEASE_BLOCKED',
        releasePolicy: decision,
      });
      return;
    }

    req.firoBReleaseDecision = decision;
    next();
  };
}
