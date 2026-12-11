# CCA30_V2 Scoring Validation Report

**Date:** 2026-12-12  
**Status:** Technical Verification Passed (`55/55` backend tests) — External Psychometric & Weighting Review Pending  
**Algorithm Version:** `cca30-v2.0.0` (Strictly non-psychometric exploratory screening)

---

## 1. Audited Scoring Modules & Formulas

| Domain | Source Module | Audited Behavior |
|---|---|---|
| **RIASEC (`Q1–Q12`)** | `cca30InterestScoring.ts` | `Q1–Q6` pick-one (`0..6` points per code). `Q7–Q12` rating grid (`LIKE_A_LOT=2`, `ITS_OKAY=1`, `NOT_FOR_ME=0`, `HAVENT_TRIED=excluded`). Requires `>= 3` valid ratings per dimension for `ratingShare` (`insufficientExposure` if `< 3`). Combines `0.40 * pickOneShare + 0.60 * ratingShare` when both exist. Detects `allRatingsIdentical` (positive/neutral/negative) and `moreThanHalfHaventTried`. |
| **Field Clusters (`Q13–Q17`)** | `cca30FieldScoring.ts` | 11 stable codes (`HLT, TEC, ENG, BUS, LAW, EDU, CRE, SCI, AGR, HOS, TRD`). `Q13` & `Q14`: `+1` each; `Q15`: `+1`; `Q16`: `+0.5` capped at `+2` (`NONE_OF_THESE_YET=0`); `Q17`: `-1` (`NONE_OPEN_TO_ALL=0`). Tracks explicit dislikes separately from raw net score (`-2..+7`) so conflicts are surfaced. |
| **Aptitude (`Q18–Q27`)** | `cca30AptitudeScoring.ts` | `1` point per correct MCQ (`0` incorrect/unanswered). Sub-totals: Numerical, Verbal, Abstract/Spatial. Provisional bands: `Developing`, `Moderate`, `Strong`. Answer keys stripped from public APIs (`getPublicCca30Questions`). |
| **Work Preferences (`Q28–Q30`)** | `cca30PreferenceScoring.ts` | `Q28` top-2 work values; `Q29` work setting; `Q30` training horizon (`UNDECIDED` flagged separately, never treated as unlimited study). |
| **Recommendations** | `cca30RecommendationService.ts` | Evaluates only `PROTOTYPE_ACTIVE` and `EXPERT_APPROVED` careers (`21` currently active; `23 PENDING_EXPERT_REVIEW` excluded). Requires independent Field + RIASEC agreement for `High` confidence; caps below `High` on uniform ratings, low exposure, or explicit Q17 conflict. FIRO-B excluded (`firoBIncludedInRanking: false`). |

---

## 2. Automated Verification Coverage (Synthetic Scenarios)

- **19 Mathematical & Edge Cases (`cca30.test.ts`):** All-R Q1–Q6, balanced RIASEC, all-36 `LIKE_A_LOT`, `HAVENT_TRIED` exclusion, `<3` ratings fallback, ties, max field `+7`, min field `-2`, Q16/Q17 exclusive options, `10/10` & `0/10` aptitude, `Q30 UNDECIDED` -> **All PASS**.
- **6 Phase 3 No-Clear-Match & Negative Evidence Scenarios (`cca30Phase3.test.ts`):** All 36 `NOT_FOR_ME` + Q17 dislikes + 0/10 aptitude, all 36 `ITS_OKAY`, all 36 `LIKE_A_LOT` + conflicting fields, strong RIASEC vs explicit cluster dislike, low exposure across all 6 dimensions -> **All PASS**.

---

## 3. Potential Scoring Limitations & Questions for External Reviewers

1. **40:60 RIASEC Weighting:** Heuristic choice pending empirical calibration against real student distributions.
2. **Provisional Aptitude Cut-offs:** `Developing / Moderate / Strong` bands across 10 items are provisional and unnormed for Indian Grade 9–12 vs UG cohorts.
3. **Stream/Eligibility Text Matching:** Profile intake subjects are presented as advisory eligibility notes rather than hard exclusions, requiring counselor validation.
4. **No-Clear-Match Experience:** Uniform neutral (`ITS_OKAY`) or uniform negative (`NOT_FOR_ME`) profiles rightly avoid `High` confidence, but student-facing counseling copy for these states should be reviewed by qualified counselors.
