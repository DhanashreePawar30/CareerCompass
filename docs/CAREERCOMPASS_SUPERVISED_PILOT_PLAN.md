# CareerCompass – Supervised Pilot Preparation Plan

**Date:** 2026-12-12  
**Current Stage:** Technical Prototype / Synthetic Testing Only (Real Student Pilot NOT YET AUTHORIZED)

---

## 1. Synthetic Testing vs Supervised Pilot

- **Internal Synthetic Testing (Active):** Uses developer-generated synthetic accounts and fictional profiles on local/staging test environments (`NODE_ENV` test/staging). Zero real students involved.
- **Supervised Student Pilot (Requires Pre-Authorization):** Small-cohort (`20–50` consenting participants) counsellor-facilitated evaluation of CCA30_V2 usability, clarity, and career-exploration value — **with FIRO-B participant release kept `BLOCKED` (`SYNTHETIC_PROTOTYPE_ONLY`)** unless all 5 FIRO-B gates are cleared separately.

---

## 2. Mandatory Pre-Pilot Entry Gates (All Must Be Checked Off Before Real Students Enter)

1. **External Expert Review (Phase 8):** Qualified career counsellors sign off on active CCA30 career records (`EXPERT_APPROVED`), populate missing `workValues`/`sourceReferences`, and review `Q1–Q30` + scoring cutoffs.
2. **Institutional & Ethics Approval:** Written authorization from host academic institution + guardian consent/minor assent forms ready.
3. **Security & Infrastructure Hardening:** Production HTTPS, `CORS_ORIGIN`, `MONGODB_URI` with automated backups, strong `JWT_SECRET`, and decision/mitigation on `HttpOnly` cookie migration.
4. **Incident & Feedback Desk:** Facilitator contact + post-assessment feedback survey prepared; rollback tested.
5. **Pilot Exit Criteria:** Zero critical data-loss/security defects, `< 2%` autosave errors, counsellor review of edge-case outputs, and formal transition decision toward psychometric validation study (`CCA30_PSYCHOMETRIC_VALIDATION_READINESS.md`).
