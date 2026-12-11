import { FiroBSixScores, FiroBSixScoresSchema } from '../../schemas/firoBContract.js';
import { FIROB_SCORE_KEYS } from './firobTypes.js';

/**
 * Strictly validates the six official FIRO-B scores (integers 0..9).
 * Rejects missing keys, null, booleans, decimals, strings, out-of-range values, and extra keys.
 */
export function validateFiroBScores(payload: unknown): FiroBSixScores {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Input requires all six scores');
  }

  const record = payload as Record<string, unknown>;
  for (const key of FIROB_SCORE_KEYS) {
    if (!(key in record)) {
      throw new Error('Input requires all six scores');
    }
    const val = record[key];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 9) {
      throw new Error(`${key} must be an integer from 0 to 9; got ${String(val)}`);
    }
  }

  const parsed = FiroBSixScoresSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(`Invalid FIRO-B score payload: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
  }

  return {
    eI: parsed.data.eI,
    wI: parsed.data.wI,
    eC: parsed.data.eC,
    wC: parsed.data.wC,
    eA: parsed.data.eA,
    wA: parsed.data.wA,
  };
}
