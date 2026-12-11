# CareerCompass – Privacy, Consent & Data Protection Readiness

**Date:** 2026-12-12  
**Disclaimer:** This framework documents engineering and governance controls required before a supervised pilot; it does **not** constitute legal advice or legal compliance certification.

---

## 1. Data Inventory & Minimization

| Category | Fields Stored | Purpose |
|---|---|---|
| **Account Identity** | `email`, `passwordHash` (`scrypt`), `role` | Authentication and strict resource ownership. |
| **Profile & Academic** | Optional name/phone/age/gender, `educationStage`, `streamOrMainSubjects`, `bestSubjects` | Contextualize advisory career eligibility notes only (no hard exclusions). |
| **CCA30 Responses & Results** | `rawResponses` (Q1–Q30), RIASEC/field/aptitude/preference scores, recommendations | Deterministic scoring, resume-on-refresh, and historical review. |
| **FIRO-B Synthetic Records** | `0–9` scores, matched rule IDs, synthetic report snapshots | Internal prototype testing only (`SYNTHETIC_PROTOTYPE_ONLY`). |

---

## 2. Consent, Minors & Institutional Prerequisites

- **No Real Student Data Yet:** Only synthetic test accounts/responses are permitted until institutional ethics/privacy approval is granted.
- **Minor Consent (`< 18` years, `CLASS_9_10` / `CLASS_11_12`):** Supervised pilot onboarding requires verifiable parent/guardian informed consent + student assent, plain-language privacy notice, and opt-out mechanism.
- **Retention & Deletion:** Pilot policy must define retention windows and an authenticated account/attempt deletion workflow (`right to erasure`) before real enrollment.
- **Research Anonymization:** Exported datasets must strip `email`, `name`, `phone`, and `ip`, replacing `studentRef` with one-way pseudonymous research IDs.
- **Third-Party Gemini Handling:** Only non-identifying scores/context may be sent to Gemini (and FIRO-B `0–9` reports remain deterministic by default). Zero student PII (name, email, phone) should be sent in LLM prompts.
