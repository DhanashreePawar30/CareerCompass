# CCA30 Psychometric Validation Readiness Framework

**Date:** 2026-12-12  
**Current Classification:** Software/Technical Prototype Only — **NOT Psychometrically Validated**

---

## 1. Critical Distinction Between Validation Types

1. **Software & Technical Correctness (Completed):** Verifies deterministic arithmetic, schema contracts, state persistence, security, and Python-TS parity (`55/55` automated tests). Does **not** measure human psychological constructs.
2. **External Expert Content Review (Pending):** Qualified career counsellors, psychometricians, and India education specialists verify item wording, scoring rationale, and occupational prerequisites.
3. **Empirical Psychometric Validation (Not Started — Requires Real Approved Study):** Statistical analysis of responses from consenting human samples across representative target cohorts.

*Note: Psychometric reliability or validity coefficients are never invented or estimated from synthetic profiles.*

---

## 2. Empirical Evidence Required Before Making Psychometric Claims

| Requirement | Concrete Study Protocol Needed |
|---|---|
| **Content Validity** | Expert panel ratings (e.g., Content Validity Ratio / Item-CVI across all `30` CCA30_V2 items and `44` career profiles). |
| **Construct Validity** | Confirmatory/Exploratory Factor Analysis on Section A RIASEC (`Q1–Q12`), Section B fields (`Q13–Q17`), Section C aptitude (`Q18–Q27`), and Section D preferences (`Q28–Q30`); convergent/discriminant checks against established career-interest inventories. |
| **Criterion-Related Validity** | Concurrent and longitudinal tracking comparing initial recommendations against stream choices, academic persistence, and satisfaction. |
| **Internal Consistency** | Empirical Cronbach's alpha / McDonald's omega across RIASEC rating scales (`Q7–Q12`) and reasoning items (`Q18–Q27`), accounting for `HAVENT_TRIED` missingness. |
| **Test-Retest Reliability** | Re-administration to a stable cohort over a 2–4 week interval to evaluate score stability. |
| **Item Analysis** | Item difficulty ($p$-value) and discrimination indices for aptitude MCQs (`Q18–Q27`), plus endorsement-rate inspection for `HAVENT_TRIED` (`Q7–Q12`) and `Q16`. |
| **Bias & Fairness Analysis** | Differential Item Functioning (DIF) and subgroup impact analysis across gender, urban/rural schooling, board type (CBSE/ICSE/State), and English vs regional-medium backgrounds. |
| **Sampling & Sample Size** | Stratified sample sizes powered for factor/item models (e.g., `n >= 300–500` across Class 9–10, Class 11–12, and Undergraduate strata). |
| **Ethics, Consent & Privacy** | Institutional ethics/IRB approval, guardian consent + student assent for minors (`< 18` years), anonymized research IDs separated from PII, and opt-out rights. |
| **Independent Statistical Review** | External psychometric/statistical audit prior to removing exploratory disclaimers. |
