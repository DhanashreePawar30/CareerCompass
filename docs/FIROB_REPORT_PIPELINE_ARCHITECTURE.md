# FIRO-B Synthetic Report Pipeline Architecture

**Phase:** 6  
**Release Policy:** `SYNTHETIC_PROTOTYPE_ONLY` (Participant release `BLOCKED`)

---

## 1. End-to-End Pipeline Flow

1. **Release Policy Gate:** `assertFiroBReleaseAllowed()` and synthetic-only guard reject `PARTICIPANT_RELEASE` (HTTP 403 / Error).
2. **Input Validation:** `validateFiroBScores()` strictly validates `{ eI, wI, eC, wC, eA, wA }` as integers `0..9`.
3. **Derived Metrics:** `calculateFiroBDerivedMetrics()` computes `TI`, `TC`, `TA`, `TE`, `TW`, `ON`, `signed_gaps`, and `absolute_gap_index`.
4. **Deterministic Rule Matching:** `loadFiroBRules()` + `matchAllRules()` + `assertClassificationCoverage()` + `buildFiroBReportContext()` match and prioritize rules from `rules.json` (`2.1.0`).
5. **Report-Context Validation:** `FiroBReportContextContractSchema.parse()` validates the complete deterministic context.
6. **Synthetic Report Generation:** `buildDeterministicSyntheticReport()` generates the 11-section report using deterministic templates (preferred for unverified/draft rules). Optional `narrativeProvider` output is strictly validated and falls back deterministically on any violation.
7. **Final Report Validation:** `validateSyntheticReportAgainstContext()` verifies schema, score immutability, rule ID traceability, unverified rule disclosure, and absence of clinical/career-prediction claims.

---

## 2. Deterministic vs AI Responsibilities

- **Deterministic TypeScript Engine:** Score validation, derived metrics, rule evaluation, classification coverage, priority/tie-break selection, traceability, and unverified rule framing.
- **AI Narrative Provider (Optional / Future):** Only permitted to explain supplied deterministic findings; never calculates scores, selects or invents rules, diagnoses a person, or predicts career success. Currently not invoked by default because all `201` evaluable rules in `rules.json` are `DRAFT_REVIEW_REQUIRED` / `UNVERIFIED` / `BLOCKED`.
