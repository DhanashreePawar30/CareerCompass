# FIRO-B Report-Context & Synthetic Report Schema

**Contract File:** `server/src/schemas/firoBReportPipelineContract.ts`

---

## 1. `FiroBReportContextContractSchema`

Contains:
- `participantRef`: synthetic participant identifier
- `scores`: `{ eI, wI, eC, wC, eA, wA }` (`0..9` integers)
- `derivedMetrics`: `{ TI, TC, TA, TE, TW, ON, signed_gaps, absolute_gap_index }`
- `matchedRuleIds` & `reportRuleIds`: deterministic rule IDs in `rules.json` / priority order
- `matchedRules`: prioritized rule entries with `priority`, `report_policy`, `profile_label`, `behavioral_description`, `strengths`, `areas_for_improvement`, `evidence_class`, `source_ids`, `source_locator`, `review_status`, `source_verification_v21`, `practitioner_signoff_v21`, `real_participant_release_v21`, `usage_rights`, and `is_verified_for_release`
- `rulebookVersion`: `"2.1.0"`
- `scoringAlgorithmVersion`: `"firob_ts_matcher_v2.1.0"`
- `dataQuality`: evaluated/matched/selected/verified/unverified counts, coverage check, notes
- `interpretationLimitations`: explicit prototype and non-diagnostic boundaries
- `releaseStatus`: `"DEVELOPMENT_TEST" | "SYNTHETIC_PROTOTYPE"`
- `releasePolicyStatus`: `"SYNTHETIC_PROTOTYPE_ONLY"`

---

## 2. `FiroBSyntheticReportSchema` (11 Sections)

1. `assessmentOverview`
2. `scoreSummary`
3. `inclusionFindings`
4. `controlFindings`
5. `affectionFindings`
6. `expressedVsWantedPatterns`
7. `matchedRuleExplanations`
8. `balancedObservations`
9. `reflectionQuestions`
10. `practicalDevelopmentSuggestions`
11. `limitationsAndDisclaimer`

Plus `traceability` (`participantRef`, `scores`, `derivedMetrics`, `matchedRuleIds`, `reportRuleIds`) and `validationWarnings`.
