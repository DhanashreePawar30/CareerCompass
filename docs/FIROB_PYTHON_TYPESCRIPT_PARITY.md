# FIRO-B Python-to-TypeScript Parity Report

**Test Suite:** `server/src/tests/firobParity.test.ts`  
**Reference Implementation:** `rule_matcher.py` (`rules.json` v2.1.0)

---

## 1. Parity Methodology

The parity harness invokes the Python reference implementation (`rule_matcher.py`) directly via `child_process.spawnSync` on identical score inputs and compares the complete JSON output of Python's `report_context(scores, rules, prototype=True)` against TypeScript's `buildFiroBReportContext(scores, rules, { prototype: true })` using `assert.deepStrictEqual`.

Every comparison checks full structural equality across:
- `scores`
- `score_summary` (`TI`, `TC`, `TA`, `TE`, `TW`, `ON`, `signed_gaps`, `absolute_gap_index`)
- `matched_rule_ids` (exact IDs and exact `rules.json` ordering)
- `report_rule_ids` (exact IDs and priority/tie-break ordering)
- `report_context` (all 15 projected fields per selected rule)
- `prototype`, `rulebook_version`, and `limitations`

---

## 2. Test Coverage Summary

- **Input Validation:** Boundary `0` and `9`, `< 0`, `> 9`, decimal (`5.5`), missing key, `null`, string (`"5"`), boolean (`true`), and unknown extra keys.
- **Derived Metrics:** Minimum totals (`0`), maximum totals (`54`), equal expressed/wanted (`0` gaps), and extreme positive/negative gaps (`+9`, `-9`).
- **Dimension-Pair Coverage:** All `300` `(e, w)` pairs (`0..9 x 0..9` across `Inclusion`, `Control`, `Affection`) verified via `assertClassificationCoverage`.
- **Boundary & Live Python Parity Cases:** `260` deterministic profiles (extreme profiles, `threshold - 1 / threshold / threshold + 1` sweeps, and seeded PRNG synthetic profiles with seed `20261211`).
- **Observed Result:** `260 / 260` exact deep-equality matches, `0` mismatches.

---

## 3. Intentional Serialization / Validation Differences

- `validateFiroBScores()` uses `FiroBSixScoresSchema` with `.strict()`, rejecting extra unknown keys on input payloads, whereas Python `validated_scores()` ignores extra keys if all six required keys are valid integers `0..9`.
- All matched outputs (`scores`, `score_summary`, `matched_rule_ids`, `report_rule_ids`, `report_context`) are 100% identical.
