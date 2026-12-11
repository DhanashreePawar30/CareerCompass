# CareerCompass – Database Design (Updated Phase 1.1)

## 1. Existing Models (`server/src/models/index.ts`)
- **Actively Used:** `UserProgress` (`user_progress` collection) — stores `email`, `personal`, `academic`, `firoBAnswers`, `customAnswers`, `firoBScores` (`normalized-v1`), `isFiroBComplete`, `isCustomComplete`, `firoBAiInsight`, `clientSavedAt`.
- **Defined & Preserved (Currently Unused by Frontend):** 16 normalized models (`User`, `AssessmentSession`, `StudentProfile`, `Skill`, `UserSkill`, `FiroBQuestion`, `FiroBResponse`, `FiroBScore`, `CognitiveQuestion`, `CognitiveOption`, `CognitiveResponse`, `TraitScore`, `Archetype`, `UserArchetypeResult`, `CareerCluster`, `CareerProfile`, `CareerRequiredSkill`, `UserCareerRecommendation`, `UserCareerComparison`, `CareerRoadmap`, `RoadmapMilestone`, `UserMilestoneProgress`).

## 2. Phase 1.1 Hardened Additive Models
Added to `server/src/models/index.ts` without modifying existing collections:
- **`CustomAssessmentAttempt` (`custom_assessment_attempts`):**
  - `studentRef` (`String`, lowercase, trimmed, indexed) — *Limitation: retained as string for compatibility with email-based `UserProgress` until JWT/`User` ObjectId auth is added.*
  - Structured `responses` sub-schema supporting all 5 CCA30 formats (`responseType`, `selectedOptionId`, `selectedOptionIds`, `mostOptionId`, `leastOptionId`, integer `bipolarValue` 1..4).
  - Structured `dimensionScores` sub-schema (`careerInterest`, `aptitude`, `workPreference`, `scoringMethod`, `isValidatedPsychometricInstrument`).
  - Partial unique index `{ studentRef: 1, assessmentVersion: 1, status: 1 }` for `status: 'in_progress'` to prevent duplicate concurrent in-progress attempts.
- **`FiroBAuthorizedAssessment` (`firob_authorized_assessments`):**
  - `studentRef` (indexed, lowercase, trimmed), `assessmentSource`, `authorizationRef`.
  - Strict `eI, wI, eC, wC, eA, wA` fields with `min: 0, max: 9` AND `Number.isInteger` Mongoose validation.
- **`FiroBRuleMatch` (`firob_rule_matches`):**
  - `assessmentId` (`ObjectId` ref `FiroBAuthorizedAssessment`), structured `derivedMetrics` sub-schema (`TI, TC, TA, TE, TW, ON, signed_gaps, absolute_gap_index`), `matchedRuleIds`, `permittedRuleIds`, `matcherVersion`, `releaseStatus`.
  - Compound unique index `{ assessmentId: 1, matcherVersion: 1 }` prevents duplicate rule matches for the same assessment and matcher version.
- **`FiroBReport` (`firob_reports`):**
  - `studentRef`, `ruleMatchId` (`ObjectId` ref `FiroBRuleMatch`), `revision` (min 1), `reportSchemaVersion`, structured `scoreSnapshot` sub-schema (`eI..wA` integer 0..9), `ruleMatchSnapshot`, `generatedContent`, `validationStatus`, `releaseStatus`, `storageRef`.
  - Compound unique index `{ studentRef: 1, ruleMatchId: 1, revision: 1 }` (when `ruleMatchId != null`) prevents accidental duplicates while permitting explicit revisions.
