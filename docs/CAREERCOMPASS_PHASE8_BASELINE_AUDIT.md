# CareerCompass – Phase 8 Baseline Audit

**Date:** 2026-12-12  
**Status:** Technical Baseline Complete — External Expert Review Pending  
**FIRO-B Release Policy:** `SYNTHETIC_PROTOTYPE_ONLY` (Participant release `BLOCKED`)

---

## 1. What Currently Exists in the Repository

| Component | Repository Evidence | Verified Counts |
|---|---|---|
| **CCA30_V2 Question Bank** | `server/src/data/cca30/v2/questions.ts` | `30` questions (`Section A: Q1–Q12`, `Section B: Q13–Q17`, `Section C: Q18–Q27`, `Section D: Q28–Q30`). |
| **CCA30 Deterministic Scoring** | `server/src/services/cca30/` (`cca30InterestScoring.ts`, `cca30FieldScoring.ts`, `cca30AptitudeScoring.ts`, `cca30PreferenceScoring.ts`, `cca30ScoringService.ts`) | RIASEC `40:60` pick-one/rating, 11 clusters (`-2..+7`), 10-item aptitude key, work values/setting/horizon, Phase 3 safeguards. |
| **CCA30 Career Catalogue** | `server/src/data/cca30/v2/careerMetadata.ts`, `cca30RecommendationService.ts` | `44` careers (`21` `PROTOTYPE_ACTIVE`, `23` `PENDING_EXPERT_REVIEW`, `0` `EXPERT_APPROVED`). |
| **FIRO-B 0–9 Rule Matcher** | `rules.json`, `rule_matcher.py`, `server/src/services/firob/` | `228` rules (`201` evaluable + `27` `GOVERNANCE`), `260/260` live Python parity comparisons passed (`0` mismatches). |
| **FIRO-B Synthetic Report Pipeline** | `server/src/services/firob/firobReportPipelineService.ts`, `releasePolicyService.ts` | 11-section deterministic synthetic report, fail-closed 5-gate guard (`SYNTHETIC_PROTOTYPE_ONLY`). |

---

## 2. What Has Been Technically Tested vs Not Scientifically Validated

- **Technically Tested (Software Behaviour Only):** Deterministic math (`19` audit cases), synthetic recommendation consistency (`15` profiles + `6` Phase 3 edge cases), catalogue integrity (`44` records), live Python-to-TypeScript FIRO-B parity (`260/260`), report validation guards, and API security (`55/55` backend tests).
- **NOT Scientifically / Empirically Validated:**
  - CCA30_V2 does **not** have empirical reliability (Cronbach's alpha, test-retest), construct/criterion validity, norming data, or differential item functioning (DIF) statistics.
  - All `21` active careers are `PROTOTYPE_ACTIVE` (`0` `EXPERT_APPROVED`); `38` of `44` careers lack external `sourceReferences`, and `26` of `44` (including `3` active hospitality records) have missing `workValues`.
  - All `201` evaluable FIRO-B rules are `DRAFT_REVIEW_REQUIRED` / `UNVERIFIED` / `BLOCKED` and do **not** have publisher licensing or qualified practitioner sign-off.

---

## 3. External Expert Reviews Required

1. **Assessment / Psychometric Reviewer:** Review all `30` CCA30_V2 items, scoring weights (`40:60` RIASEC, `+0.5..+1/-1` field weights), and provisional aptitude bands (`Developing`, `Moderate`, `Strong`).
2. **India Career Counsellor / Domain SMEs:** Verify and sign off `EXPERT_APPROVED` metadata (especially regulated careers: Medical Doctor, Physiotherapist, Veterinarian, Lawyer, Chartered Accountant, Aviation Maintenance Engineer, Commercial Pilot, Clinical/Counselling Psychologist) and missing `workValues` / `sourceReferences`.
3. **Licensed FIRO-B Practitioner & Rights Reviewer:** Review all `201` evaluable rules (`FIROB_RULE_EXPERT_VALIDATION_MATRIX.md`) and clear all 5 release gates before any real-participant FIRO-B use.

---

## 4. Known Limitations & Risks

- Prototype outputs must be presented strictly as non-diagnostic exploration aids.
- No career may be marked `EXPERT_APPROVED` and no FIRO-B rule may be enabled for participants without auditable external sign-off.
