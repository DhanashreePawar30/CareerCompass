# FIRO-B TypeScript Port – Read-Only Audit

**Status:** Phase 5 Audit Complete  
**Release Policy:** `SYNTHETIC_PROTOTYPE_ONLY` (Participant release remains `BLOCKED`)  
**Rulebook Version:** `2.1.0` (`rules.json`, verified `228` rule records)

---

## 1. Python File Structure

| File | Location | Role |
|---|---|---|
| `rule_matcher.py` | Root (`CareerCompass/rule_matcher.py`) | Self-contained deterministic rule evaluator, score summary calculator, coverage checker, report context selector, and self-test harness (`test_rulebook()`). |
| `rules.json` | Root (`CareerCompass/rules.json`) | Authoritative JSON package (`schema_version: "2.1.0"`) containing release policy metadata, 4 source entries, 228 rule records, and report contract metadata. |

No external Python scoring or preprocessing modules are imported by `rule_matcher.py`. It uses only Python standard-library modules (`ast`, `json`, `re`, `pathlib.Path`, and `random` inside `test_rulebook()`).

---

## 2. Input Schema & 3. Six Official Score Inputs

`validated_scores(payload)` in `rule_matcher.py` enforces:
- `payload` must be a `dict` containing all six keys: `KEYS = ("eI", "wI", "eC", "wC", "eA", "wA")`.
- Each value `v` must satisfy `type(v) is int` (strictly `int`, rejecting `bool`, `float`, `str`, `None`) and `0 <= v <= 9`.
- Note: `validated_scores` ignores extra keys in `payload` if all six required keys are present; in TypeScript, `FiroBSixScoresSchema` uses `.strict()` to reject unknown keys as well.

---

## 4. Derived Metric Calculations

`score_summary(x)` computes from validated integer scores:
- `TI = eI + wI` (range `0..18`)
- `TC = eC + wC` (range `0..18`)
- `TA = eA + wA` (range `0..18`)
- `TE = eI + eC + eA` (range `0..27`)
- `TW = wI + wC + wA` (range `0..27`)
- `ON = TE + TW` (range `0..54`)
- `signed_gaps`:
  - `Inclusion = eI - wI` (range `-9..9`)
  - `Control = eC - wC` (range `-9..9`)
  - `Affection = eA - wA` (range `-9..9`)
- `absolute_gap_index = abs(Inclusion) + abs(Control) + abs(Affection)` (range `0..27`)

---

## 5. Rule Matching Algorithm

1. `load_rules(filename)`:
   - Reads `rules.json` (UTF-8), asserts `schema_version == "2.1.0"`, checks uniqueness of `rule_id` across all `228` rules, and returns `package["rules"]`.
2. `match_all(scores, rules)`:
   - Validates `scores` via `validated_scores(scores)`.
   - Iterates `rules` in original `rules.json` order, excluding `rule_layer == "GOVERNANCE"` (`27` `SYS-01..SYS-27` rules), leaving `201` evaluable rules.
   - Evaluates `r["condition_expression"]` via `eval_rule(expression, x)`.
3. `normalize(raw)` + `calculate(n, context)`:
   - If `raw.strip().upper() == "ALWAYS"` -> `"True"`.
   - Case-insensitive word-boundary replacements: `AND` -> `and`, `OR` -> `or`, `ABS(` -> `abs(`.
   - Operator replacements: `<>` -> `!=`, single `=` (not preceded by `!<>=` and not followed by `=`) -> `==`.
   - Parses via `ast.parse(normalized, mode="eval")` and evaluates safely with a restricted AST walker supporting:
     - `Expression`, `Constant` (`int` or `bool`), `Name` (must be in `KEYS`),
     - `BoolOp` (`And`, `Or`), `BinOp` (`Add`, `Sub`), `UnaryOp` (`USub`, `UAdd`),
     - `Call` (`abs` with 1 positional argument, no keywords),
     - `Compare` (`Lt`, `LtE`, `Gt`, `GtE`, `Eq`, `NotEq`, including chained comparisons).
4. `assert_classification_coverage(matched)`:
   - Verifies exact structural coverage per dimension (`Inclusion`, `Control`, `Affection`):
     - `INDIVIDUAL`: `2`
     - `PAIR_COMBINATION`: `1`
     - `GAP_MAGNITUDE`: `1`
     - `GAP_DIRECTION`: `1`
     - `DIMENSION_TOTAL`: `1`
   - Verifies global layers:
     - `GLOBAL_TOTAL`: `2`
     - `OVERALL_NEED`: `1`
     - `DOMINANCE`: `1`
   - Total mandatory core classification matches per profile = `(2+1+1+1+1)*3 + 2 + 1 + 1 = 22`? Wait: `6*3 + 4 = 22` classification rules, of which `CORE_DRAFT` count in `report_context` is checked against `13` in non-prototype mode.

---

## 6. Rule Priority, Ordering & Selection (`report_context`)

- `matched_rule_ids` preserves the exact order in which rules appear in `rules.json`.
- `POLICY_WEIGHT = {"CORE_DRAFT": 4, "SUPPORT_DRAFT": 3, "OPTIONAL_DRAFT": 2, "EXPLORATORY_HOLD": 0, "SYSTEM_EXCLUDE": 0}`.
- In `prototype=True` mode: `allowed` filters `matches` where `POLICY_WEIGHT.get(r["report_policy"], 0) > 0`.
- In `prototype=False` mode: `allowed` additionally requires:
  - `review_status == "APPROVED"`
  - `practitioner_signoff_v21 == "APPROVED"`
  - `source_verification_v21 == "VERIFIED"`
  - `real_participant_release_v21 == "ALLOWED"`
  - `usage_rights == "CLEARED"`
  - Exactly `13` `CORE_DRAFT` rules in `allowed`, otherwise raises `PermissionError`.
- Selection & capping:
  - `core`: all `CORE_DRAFT` rules in `allowed` (in `rules.json` order).
  - `support`: `SUPPORT_DRAFT` rules in `allowed` sorted by `-int(r["priority"])` (Python `sorted` is stable, so ties preserve `rules.json` order), sliced `[:9]`.
  - `optional`: `OPTIONAL_DRAFT` rules in `allowed` sorted by `-int(r["priority"])` (stable), sliced `[:4]`.
  - `selected = core + support + optional`.

---

## 7. Threshold and Boundary Conditions

Across the `228` rules in `rules.json`:
- Verified `228` total rules (`201` evaluable + `27` `GOVERNANCE` rules).
- Verified AST node types: `Add`, `And`, `BinOp`, `BoolOp`, `Call` (`abs`), `Compare` (`Eq`, `Gt`, `GtE`, `Lt`, `LtE`, `NotEq`), `Constant` (`bool`, `int`), `Expression`, `Name`, `Or`, `Sub`, `UnaryOp` (`USub`).
- Integer constants observed in `rules.json`: `0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 18, 19, 20, 26, 27, 38, 39, 54`.
- Priority values observed: `40, 45, 48, 55, 74, 75, 80, 85, 90, 95, 98, 100`.
- All `27` `ALWAYS` expressions belong to `GOVERNANCE` (`SYS-01..SYS-27`).

---

## 8. Output Schema (`report_context`)

Returns a dictionary with:
- `scores`: `{ eI, wI, eC, wC, eA, wA }`
- `score_summary`: `{ TI, TC, TA, TE, TW, ON, signed_gaps: { Inclusion, Control, Affection }, absolute_gap_index }`
- `matched_rule_ids`: `string[]` (all matched non-governance rule IDs in `rules.json` order)
- `report_rule_ids`: `string[]` (selected `core + support + optional` rule IDs)
- `report_context`: array of objects projected to 15 fields:
  `rule_id`, `rule_layer`, `dimension`, `profile_label`, `behavioral_description`, `strengths`, `areas_for_improvement`, `evidence_class`, `source_ids`, `review_status`, `claim_strength`, `report_slot_v21`, `source_locator`, `evidence_gate_v21`, `source_verification_v21`
- `prototype`: `boolean`
- `rulebook_version`: `"2.1.0"`
- `limitations`: `"Draft FIRO-B-informed insights; not an authorized or practitioner-validated FIRO-B report."`

---

## 9. Error Handling

- Invalid/missing scores (`None`, `bool`, `float`, `str`, `<0`, `>9`, missing key) -> `ValueError`.
- Duplicate `rule_id` in `rules.json` -> `ValueError`.
- Unsupported AST node or operator -> `ValueError`.
- Missing classification coverage -> `ValueError`.
- `prototype=False` when `<13` practitioner-approved `CORE_DRAFT` rules -> `PermissionError`.

---

## 10. All Dependencies

- Python standard library only: `ast`, `json`, `re`, `pathlib`, `random` (test only).
- Data dependency: `rules.json` (`schema_version: "2.1.0"`, 228 rules).

---

## 11. Differences Between Python Logic & Existing TypeScript Architecture

1. **Legacy 0–100 Custom FIRO-B vs 0–9 Official Workflow:** Existing `POST /api/ai/firob-synthesis` and `UserProgress` use a custom 0–100 normalized questionnaire, whereas `rule_matcher.py` and `FiroBSixScoresSchema` operate strictly on 0–9 integer scores.
2. **Existing TS Foundation:** `server/src/schemas/firoBContract.ts`, `server/src/services/firob/releasePolicyService.ts`, `server/src/middleware/firobReleaseGuard.ts`, and Mongoose models (`FiroBAuthorizedAssessment`, `FiroBRuleMatch`, `FiroBReport`) already define the 0–9 contract and `SYNTHETIC_PROTOTYPE_ONLY` 5-gate guard, but no TypeScript rule loader, expression evaluator, metrics calculator, or rule matcher exists yet.
3. **Strictness:** `FiroBSixScoresSchema` uses `.strict()` (rejects unknown keys), whereas Python `validated_scores` ignores extra keys. In our TypeScript validation service, we will preserve strict rejection of unknown keys and non-integer/boolean/string/null/out-of-range inputs.
