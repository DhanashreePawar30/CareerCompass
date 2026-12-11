# FIRO-B Rule Data Integrity Report

**Dataset:** `rules.json`  
**Schema Version:** `2.1.0`  
**Validator:** `validateFiroBRuleDataset()` in `server/src/services/firob/firobRuleLoader.ts`

---

## 1. Verified Dataset Counts

- **Total rule records:** `228`
- **Unique `rule_id`s:** `228` (`0` duplicates)
- **Evaluable rules:** `201`
- **Governance rules (`rule_layer: "GOVERNANCE"`):** `27` (`SYS-01..SYS-27`, all with `condition_expression: "ALWAYS"`)
- **Validation errors:** `0`

---

## 2. Verified Schema & Expression Properties

- **Metrics referenced:** `eA`, `eC`, `eI`, `wA`, `wC`, `wI` (no unapproved variables).
- **Numeric thresholds present in predicates:** `0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 18, 19, 20, 26, 27, 38, 39, 54`.
- **Report policies:** `CORE_DRAFT` (58), `SUPPORT_DRAFT` (59), `OPTIONAL_DRAFT` (34), `EXPLORATORY_HOLD` (50), `SYSTEM_EXCLUDE` (27).
- **Review status:** `DRAFT_REVIEW_REQUIRED` (201), `SYSTEM_ONLY` (27). No rule is marked practitioner-approved (`APPROVED`) for real-participant release.
- **Release policy in `rules.json`:** `SYNTHETIC_PROTOTYPE_ONLY`.
