import {
  FiroBDerivedMetrics,
  FiroBDerivedMetricsSchema,
  FiroBSixScores,
} from '../../schemas/firoBContract.js';
import { validateFiroBScores } from './firobValidationService.js';

/**
 * Computes FIRO-B derived totals and signed/absolute gaps matching rule_matcher.py score_summary().
 */
export function calculateFiroBDerivedMetrics(input: FiroBSixScores | unknown): FiroBDerivedMetrics {
  const x = validateFiroBScores(input);

  const TI = x.eI + x.wI;
  const TC = x.eC + x.wC;
  const TA = x.eA + x.wA;
  const TE = x.eI + x.eC + x.eA;
  const TW = x.wI + x.wC + x.wA;
  const ON = TE + TW;

  const Inclusion = x.eI - x.wI;
  const Control = x.eC - x.wC;
  const Affection = x.eA - x.wA;

  const absolute_gap_index = Math.abs(Inclusion) + Math.abs(Control) + Math.abs(Affection);

  return FiroBDerivedMetricsSchema.parse({
    TI,
    TC,
    TA,
    TE,
    TW,
    ON,
    signed_gaps: {
      Inclusion,
      Control,
      Affection,
    },
    absolute_gap_index,
  });
}
