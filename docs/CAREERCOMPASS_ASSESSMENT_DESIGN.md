# CareerCompass – Assessment Design (CCA30 v2 Implemented)

## 1. Separation of the Two Assessment Systems
1. **FIRO-B Assessment (Interpersonal):**
   - Legacy UI quiz (`firoBQuestions.ts`) and separate `FIRO_B.zip` 0–9 pipeline (`releasePolicyService.ts` + `firobReleaseGuard.ts`, `SYNTHETIC_PROTOTYPE_ONLY`).
   - **FIRO-B is excluded from initial CCA30 v2 career ranking** (`firoBIncludedInRanking: false`).
2. **CareerCompass CCA30 v2 Assessment (`CCA30_V2` — Implemented):**
   - **Authoritative Question Source:** `CareerCompass CCA30 v2 – Proposed Question Bank.pdf` (30 questions verbatim in `server/src/data/cca30/v2/questions.ts`).
   - **Authoritative Scoring Source:** `CCA30_v2_scoring_implementation_spec.md` (`server/src/services/cca30/*`).
   - **Structure:**
     - Profile Intake (unscored): Education stage, stream/main subjects, 2 best subjects.
     - Section A (Q1–Q12): 6 pick-one + 6 six-activity rating grids (`LIKE_A_LOT`, `ITS_OKAY`, `NOT_FOR_ME`, `HAVENT_TRIED`) -> RIASEC (`R, I, A, S, E, C`).
     - Section B (Q13–Q17): 11 career clusters (`HLT, TEC, ENG, BUS, LAW, EDU, CRE, SCI, AGR, HOS, TRD`), Q16 experience (`+0.5` capped at `+2`, exclusive `NONE_OF_THESE_YET`), Q17 dislikes (`-1` up to `-2`, exclusive `NONE_OPEN_TO_ALL`).
     - Section C (Q18–Q27): 10 reasoning MCQs (Numerical, Verbal, Abstract & Spatial) with server-only answer keys.
     - Section D (Q28–Q30): 2 work values, 1 work setting, 1 training horizon (including `UNDECIDED`).
   - **Provisional Status:** `isValidatedPsychometricInstrument: false`. Requires expert review, readability check, and pilot validation before treating norms/bands as final.

## 2. Documented Contradictions Between PDF and Markdown Spec
1. **Max Positive Field Score:** PDF p. 12 states `3.5`, whereas Markdown Spec Section 3 states `7` (`2 + 2 + 1 + 2 = 7`). Implemented exact Markdown formula (`Q13_c + Q14_c + Q15_c + min(0.5 * ExperienceCount_c, 2) - DislikePoints_c`).
2. **FIRO-B Weighting:** PDF p. 14 proposes a `15%` FIRO-B starting weight, whereas Markdown Spec Section 7 explicitly prohibits FIRO-B in initial CCA30 ranking. Followed Markdown Spec (`firoBIncludedInRanking: false`).
