# FIRO-B Synthetic Report Validation & Safety Rules

**Validator:** `validateSyntheticReportAgainstContext()` in `server/src/services/firob/firobReportPipelineService.ts`

---

## Validation Checks Enforced

1. **Schema Conformance:** Validates all 11 sections, traceability, and version fields against `FiroBSyntheticReportSchema`.
2. **Score & Metric Immutability:** Rejects any report where `traceability.scores`, `scoreSummary.scores`, `traceability.derivedMetrics`, or `scoreSummary.derivedMetrics` differ from the deterministic context.
3. **Rule ID Traceability:** Rejects any `ruleId` or `citedRuleIds` entry not present in `context.matchedRuleIds`.
4. **Unverified Rule Safeguard:** Rejects any report marking an unverified rule (`DRAFT_REVIEW_REQUIRED` / `UNVERIFIED` / `BLOCKED`) as `isVerified: true`.
5. **Missing Evidence Handling:** When no rules exist for a dimension, `evidenceStatus` is set to `INSUFFICIENT_EVIDENCE` rather than fabricating findings.
6. **Prohibited Language Guard:** Rejects clinical/diagnostic claims (`diagnose`, `disorder`, `pathology`, `clinically proven`), career-success predictions (`predicts career success`, `determines your career`), and false `practitioner-approved` claims.
7. **Release Policy Guard:** Blocks `PARTICIPANT_RELEASE` in `buildValidatedFiroBReportContext()` even if approval gates are supplied, preserving `SYNTHETIC_PROTOTYPE_ONLY`.
