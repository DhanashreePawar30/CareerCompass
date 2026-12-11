# CareerCompass – Phase 1 & 1.1 Changelog

## Phase 2 (CCA30 v2 Implementation)
- **Question Bank & Metadata (`server/src/data/cca30/v2/`):**
  - `questions.ts`: Implemented all 30 `CCA30_V2` questions verbatim from `CareerCompass CCA30 v2 – Proposed Question Bank.pdf` (Section A Q1–Q12, Section B Q13–Q17, Section C Q18–Q27, Section D Q28–Q30), with server-only answer keys & `getPublicCca30Questions(seed)`.
  - `careerMetadata.ts`: Added explicit, versioned career exploration metadata across all 11 clusters (`HLT..TRD`).
- **Backend Scoring & Recommendation Services (`server/src/services/cca30/`):**
  - `cca30ValidationService.ts`, `cca30InterestScoring.ts`, `cca30FieldScoring.ts`, `cca30AptitudeScoring.ts`, `cca30PreferenceScoring.ts`, `cca30RecommendationService.ts`, `cca30ScoringService.ts`.
  - FIRO-B is excluded from initial CCA30 ranking (`firoBIncludedInRanking: false`).
- **Database & API (`server/src/models/index.ts`, `server/src/routes/cca30Routes.ts`, `server/src/index.ts`):**
  - Extended `CustomAssessmentAttempt` (backward-compatible) for `CCA30_V2` `rawResponses`, `profileIntake`, `results`, and version metadata.
  - Mounted `/api/cca30/*` endpoints (questions, attempts start/resume, save responses, submit, results).
- **Frontend (`CareerCompass/src/`):**
  - Created `services/cca30Service.ts` and `pages/Cca30ResultsPage.tsx`.
  - Rebuilt `pages/CustomQuestionPage.tsx` for Profile Intake + all 4 CCA30 v2 sections & response formats + review/submit.
  - Unlocked CCA 30 in `AssessmentHubPage.tsx` and linked CCA30 v2 in `DashboardPage.tsx` and `App.tsx`.
- **Tests:** Added 6 comprehensive CCA30 v2 test suites in `server/src/tests/cca30.test.ts` (20/20 server tests passing).

## Phase 1.1 Corrections
- **Hardened Mongoose Models (`server/src/models/index.ts`):**
  - Added `Number.isInteger` + `min: 0, max: 9` validator on `FiroBAuthorizedAssessment` (`eI..wA`) and `FiroBReport.scoreSnapshot`.
  - Updated `CustomAssessmentAttempt.responses` to structured sub-schema supporting all 5 CCA30 response formats and added partial unique index on active `in_progress` attempts.
  - Added `{ assessmentId: 1, matcherVersion: 1 }` unique index and structured `derivedMetrics` sub-schema on `FiroBRuleMatch`.
  - Added `revision` + `{ studentRef: 1, ruleMatchId: 1, revision: 1 }` partial unique index on `FiroBReport`.
- **Reliable Career Database Validation (`CareerCompass/src/data/careerDatabase.ts` & `careerDatabase.test.ts`):**
  - Parameterized `validateCareerDatabase()`, added missing-cluster-assignment check, added dev-only startup check (no per-render cost), and added 4 unit tests in `careerDatabase.test.ts`.
- **FIRO-B Release Policy Enforcement (`releasePolicyService.ts` & `middleware/firobReleaseGuard.ts`):**
  - Hardened `evaluateFiroBReleasePolicy()` against missing/malformed gate configs; added `assertFiroBReleaseAllowed()` and `requireFiroBReleasePolicy()` Express middleware returning HTTP 403 when `PARTICIPANT_RELEASE` is blocked.
- **Corrected CCA30 Contracts (`server/src/schemas/customAssessmentContract.ts`):**
  - Updated split from 10/10/10 to **11/11/8** (`CCA30_SECTION_COUNTS`), added discriminated union for all 5 response formats, added `correctOptionId` + `toPublicQuestion()`, and added `validateAttemptResponses()`.
- **Expanded Tests (`server/src/tests/phase1.test.ts` & `CareerCompass/src/data/careerDatabase.test.ts`):**
  - Added tests for all 5 CCA30 response formats, aptitude key validation, missing/unknown responses, release policy edge cases/middleware, and career database validation.
