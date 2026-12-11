# FIRO-B Rule Matcher – TypeScript Architecture

**Version:** `2.1.0`  
**Release Policy:** `SYNTHETIC_PROTOTYPE_ONLY` (Participant release `BLOCKED`)

---

## 1. Module Structure (`server/src/services/firob/`)

| Module | Responsibility |
|---|---|
| `firobTypes.ts` | Shared TypeScript types for `FiroBRuleRecord`, `FiroBRulesPackage`, `FiroBReportContextResult`, `FiroBRuleIntegrityReport`, and `POLICY_WEIGHT`. |
| `firobValidationService.ts` | Strict 0–9 integer validation (`validateFiroBScores`) using `FiroBSixScoresSchema`. Rejects missing keys, `null`, booleans, decimals, strings, out-of-range values, and unknown keys. |
| `firobMetricsService.ts` | Deterministic derived metrics (`calculateFiroBDerivedMetrics`): `TI`, `TC`, `TA`, `TE`, `TW`, `ON`, `signed_gaps` (`Inclusion`, `Control`, `Affection`), and `absolute_gap_index`. |
| `firobRuleLoader.ts` | Loads `rules.json`, verifies `schema_version === "2.1.0"` and unique `rule_id`s (`loadFiroBRules`), and runs full dataset integrity checks (`validateFiroBRuleDataset`). |
| `firobRuleMatcher.ts` | Safe recursive-descent expression parser (`parseConditionExpression`), AST evaluator (`evaluateAst`), `matchAllRules`, `assertClassificationCoverage`, and `buildFiroBReportContext`. |
| `releasePolicyService.ts` | Fail-closed 5-gate release policy evaluator (`evaluateFiroBReleasePolicy`, `assertFiroBReleaseAllowed`). |

---

## 2. Expression Evaluation Design

`firobRuleMatcher.ts` never uses `eval()`, `new Function()`, or any LLM/probabilistic logic. It mirrors `rule_matcher.py`:
1. `normalizeConditionExpression()` converts `ALWAYS` -> `True`, `AND`/`OR` -> `and`/`or`, `ABS(` -> `abs(`, `<>` -> `!=`, and single `=` -> `==`.
2. `parseConditionExpression()` builds a restricted AST supporting:
   - Integer and boolean constants
   - The six score identifiers (`eI`, `wI`, `eC`, `wC`, `eA`, `wA`)
   - Unary `+` / `-`, binary `+` / `-`, and `abs(expr)`
   - Comparisons (`<`, `<=`, `>`, `>=`, `==`, `!=`), including chained comparisons
   - Boolean `and` / `or` with standard precedence and parentheses
3. `evaluateAst()` evaluates the AST deterministically against validated scores.

---

## 3. Release Policy & CCA30 Isolation

- `buildFiroBReportContext(..., { prototype: false })` and `PARTICIPANT_RELEASE` requests are blocked fail-closed by `assertFiroBReleaseAllowed(requestedMode, DEFAULT_APPROVAL_GATES)` (HTTP 403).
- Legacy `POST /api/assessment/firo-b/scores` and `POST /api/ai/firob-synthesis` (custom 0–100 workflow) remain separate and untouched.
- No public FIRO-B 0–9 report endpoint was exposed.
- FIRO-B remains strictly isolated from CCA30_V2 scoring, career ranking, and recommendations.
