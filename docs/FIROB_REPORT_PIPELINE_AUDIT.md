# FIRO-B Report Pipeline – Pre-Implementation Audit

**Status:** Phase 6 Audit Complete  
**Release Policy:** `SYNTHETIC_PROTOTYPE_ONLY` (Participant release remains `BLOCKED`)  
**Rulebook Version:** `2.1.0` (`228` rules total: `201` evaluable, `27` `GOVERNANCE`)

---

## 1. Existing Deterministic Engine (`server/src/services/firob/`)

| Module | Status | Reusable Capabilities |
|---|---|---|
| `firobTypes.ts` | Ready | `FiroBRuleRecord`, `FiroBReportContextResult`, `POLICY_WEIGHT`, `REPORT_CONTEXT_FIELDS`. |
| `firobValidationService.ts` | Ready | `validateFiroBScores()` strict 0–9 integer validation (rejects missing keys, `null`, floats, strings, booleans, extra keys). |
| `firobMetricsService.ts` | Ready | `calculateFiroBDerivedMetrics()` computing `TI`, `TC`, `TA`, `TE`, `TW`, `ON`, `signed_gaps`, and `absolute_gap_index`. |
| `firobRuleLoader.ts` | Ready | `loadFiroBRules()` and `validateFiroBRuleDataset()` loading and verifying all `228` rules in `rules.json`. |
| `firobRuleMatcher.ts` | Ready | `matchAllRules()`, `assertClassificationCoverage()`, and `buildFiroBReportContext()` with `260/260` Python parity. |
| `releasePolicyService.ts` | Ready | Fail-closed 5-gate `evaluateFiroBReleasePolicy()` and `assertFiroBReleaseAllowed()`. |

---

## 2. Existing Contracts, Models, Guards & AI Services

- **`server/src/schemas/firoBContract.ts`**: Defines `FiroBSixScoresSchema`, `FiroBDerivedMetricsSchema`, `ReleaseModeSchema` (`DEVELOPMENT_TEST | SYNTHETIC_PROTOTYPE | PARTICIPANT_RELEASE`), and the 10-section `FiroBReportContractSchema`.
- **`server/src/middleware/firobReleaseGuard.ts`**: Express middleware `requireFiroBReleasePolicy()` returning HTTP 403 (`FIRO_B_PARTICIPANT_RELEASE_BLOCKED`) whenever `PARTICIPANT_RELEASE` is requested without all 5 gates explicitly `true`.
- **`server/src/models/index.ts`**: Defines `FiroBAuthorizedAssessment`, `FiroBRuleMatch`, and `FiroBReport` Mongoose models.
- **`server/src/services/ai/geminiContract.ts`**: Defines `IGeminiReportService`, `GeminiReportInput`, `GeminiReportResult`, `isGeminiConfigured()`, and `getGeminiModel()`. No Gemini SDK (`@google/genai`) is installed in `server/package.json`.
- **`server/src/services/ai/firoBSynthesisService.ts` & `openaiClient.ts`**: Legacy custom `0–100` normalized FIRO-B synthesis service used by `POST /api/ai/firob-synthesis` (separate from the official `0–9` rulebook workflow and must remain untouched).

---

## 3. Key Findings & Provider Decision

1. **Rule Review Status:** All `201` evaluable rules in `rules.json` have `review_status: "DRAFT_REVIEW_REQUIRED"`, `source_verification_v21: "UNVERIFIED"`, and `real_participant_release_v21: "BLOCKED"`.
2. **Narrative Strategy:** Because `100%` of evaluable rules are currently unverified/draft, the synthetic report pipeline must use a **deterministic template generator** by default rather than asking an LLM to elaborate unverified rules.
3. **Optional AI Guardrail Boundary:** Any future or injected AI narrative provider (e.g., conforming to `geminiContract.ts`) must be strictly constrained behind a validator that rejects unsupported rule IDs, score modifications, invented findings, or clinical/diagnostic claims, and falls back deterministically.
4. **Route Safety:** No public FIRO-B `0–9` report endpoint exists and none should be exposed while `SYNTHETIC_PROTOTYPE_ONLY` is active.
