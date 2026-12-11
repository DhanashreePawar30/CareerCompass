import { ReleaseMode, ReleaseModeSchema } from '../../schemas/firoBContract.js';

export interface ApprovalGateStatus {
  instrumentAuthorization: boolean;
  practitionerReview: boolean;
  evidenceVerification: boolean;
  privacyApproval: boolean;
  reportQa: boolean;
}

export interface ReleasePolicyDecision {
  requestedMode: ReleaseMode;
  effectiveMode: ReleaseMode;
  allowed: boolean;
  isSyntheticOnly: boolean;
  rulebookPolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY';
  blockedReasons: string[];
  auditTimestamp: string;
}

/**
 * Default gate status reflects rules.json v2.1.0:
 * All real-participant approvals remain pending/blocked.
 */
export const DEFAULT_APPROVAL_GATES: ApprovalGateStatus = {
  instrumentAuthorization: false,
  practitionerReview: false,
  evidenceVerification: false,
  privacyApproval: false,
  reportQa: false,
};

const GATE_LABELS: Record<keyof ApprovalGateStatus, string> = {
  instrumentAuthorization: 'Official FIRO-B instrument and scoring authorization is pending',
  practitionerReview: 'Qualified practitioner interpretation review is pending',
  evidenceVerification: 'External source verification and usage rights are pending',
  privacyApproval: 'Student data privacy approval is pending',
  reportQa: 'Report QA sign-off is pending',
};

/**
 * Normalizes potentially missing or malformed gate configuration fail-closed:
 * only an explicit boolean `true` satisfies a gate.
 */
function normalizeGates(rawGates: unknown): { gates: ApprovalGateStatus; malformedConfig: boolean } {
  if (!rawGates || typeof rawGates !== 'object') {
    return { gates: { ...DEFAULT_APPROVAL_GATES }, malformedConfig: rawGates !== undefined };
  }
  const obj = rawGates as Record<string, unknown>;
  let malformedConfig = false;
  const normalized: ApprovalGateStatus = {
    instrumentAuthorization: obj.instrumentAuthorization === true,
    practitionerReview: obj.practitionerReview === true,
    evidenceVerification: obj.evidenceVerification === true,
    privacyApproval: obj.privacyApproval === true,
    reportQa: obj.reportQa === true,
  };
  for (const key of Object.keys(GATE_LABELS) as Array<keyof ApprovalGateStatus>) {
    if (key in obj && typeof obj[key] !== 'boolean') {
      malformedConfig = true;
    }
  }
  return { gates: normalized, malformedConfig };
}

/**
 * Centralized fail-closed FIRO-B release policy evaluator.
 * Real-participant release is blocked unless every approval gate is explicitly boolean true
 * and the requested mode is valid.
 */
export function evaluateFiroBReleasePolicy(
  requestedMode: ReleaseMode | unknown = 'SYNTHETIC_PROTOTYPE',
  rawGates: ApprovalGateStatus | unknown = DEFAULT_APPROVAL_GATES
): ReleasePolicyDecision {
  const auditTimestamp = new Date().toISOString();
  const parsedMode = ReleaseModeSchema.safeParse(requestedMode);
  const safeRequestedMode: ReleaseMode = parsedMode.success ? parsedMode.data : 'SYNTHETIC_PROTOTYPE';
  const { gates, malformedConfig } = normalizeGates(rawGates);

  const blockedReasons = (Object.keys(GATE_LABELS) as Array<keyof ApprovalGateStatus>)
    .filter((key) => gates[key] !== true)
    .map((key) => GATE_LABELS[key]);

  if (!parsedMode.success) {
    blockedReasons.unshift('Invalid or missing release mode; defaulting fail-closed to SYNTHETIC_PROTOTYPE');
  }
  if (malformedConfig) {
    blockedReasons.unshift('Malformed approval gate configuration detected; failing closed');
  }

  if (!parsedMode.success) {
    return {
      requestedMode: safeRequestedMode,
      effectiveMode: 'SYNTHETIC_PROTOTYPE',
      allowed: false,
      isSyntheticOnly: true,
      rulebookPolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY',
      blockedReasons,
      auditTimestamp,
    };
  }

  if (safeRequestedMode === 'PARTICIPANT_RELEASE') {
    if (blockedReasons.length > 0) {
      return {
        requestedMode: safeRequestedMode,
        effectiveMode: 'SYNTHETIC_PROTOTYPE',
        allowed: false,
        isSyntheticOnly: true,
        rulebookPolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY',
        blockedReasons,
        auditTimestamp,
      };
    }

    return {
      requestedMode: safeRequestedMode,
      effectiveMode: 'PARTICIPANT_RELEASE',
      allowed: true,
      isSyntheticOnly: false,
      rulebookPolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY',
      blockedReasons: [],
      auditTimestamp,
    };
  }

  return {
    requestedMode: safeRequestedMode,
    effectiveMode: safeRequestedMode,
    allowed: true,
    isSyntheticOnly: true,
    rulebookPolicyStatus: 'SYNTHETIC_PROTOTYPE_ONLY',
    blockedReasons,
    auditTimestamp,
  };
}

/**
 * Service-level enforcement helper for future FIRO-B 0..9 rule-matching and report services.
 */
export function assertFiroBReleaseAllowed(
  requestedMode: ReleaseMode | unknown = 'SYNTHETIC_PROTOTYPE',
  rawGates: ApprovalGateStatus | unknown = DEFAULT_APPROVAL_GATES
): ReleasePolicyDecision {
  const decision = evaluateFiroBReleasePolicy(requestedMode, rawGates);
  if (!decision.allowed) {
    const err = new Error(`FIRO-B release blocked: ${decision.blockedReasons.join('; ')}`);
    (err as Error & { statusCode?: number; decision?: ReleasePolicyDecision }).statusCode = 403;
    (err as Error & { statusCode?: number; decision?: ReleasePolicyDecision }).decision = decision;
    throw err;
  }
  return decision;
}
