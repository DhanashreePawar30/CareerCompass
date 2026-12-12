# CareerCompass – Frontend UI & Assessment Integration Audit

**Date:** 2026-12-12  
**Scope:** Complete read-only inspection of `CareerCompass/src/` routes, pages, context, services, and corresponding backend APIs.

---

## 1. Root Causes Identified

### A. Why `"Coming Soon"` Still Appears
1. **`CareerCompass/src/pages/DashboardPage.tsx` (Lines 201–204):** Hero status strip hardcodes `CCA 30: Coming Soon` regardless of actual `latestCca30` attempt state.
2. **`CareerCompass/src/pages/ProcessingPage.tsx` (Lines 211–237):** Displays a locked `"Coming Soon"` card stating *"CCA 30 is currently under development"* after completing FIRO-B instead of linking to `/assessment/custom`.

### B. Why the Dashboard Displays Only FIRO-B & Misrepresents Completion
1. **`DashboardPage.tsx` (Lines 173–199 & 209–488):**
   - Hardcodes `"FIRO-B Complete"` in the hero status pill and metadata bar even when `isFiroBComplete === false`.
   - Unconditionally renders FIRO-B matrix charts and dimension cards even when incomplete, while showing `0` / default values instead of a clear incomplete/unavailable state.
   - Only renders a bottom CTA card for CCA30 without displaying actual RIASEC profile bars, aptitude category summary, top career field clusters, career recommendations, or completion progress (`answeredCount/30`).
   - Lacks loading/error handling for CCA30 data fetching (`fetchLatestCca30Attempt` silently catches and ignores errors).
   - Lacks a unified assessment history section listing both CCA30 historical attempts and FIRO-B completion status.
2. **`Navbar.tsx` (Lines 36–63):** Gates `Dashboard` and `Log out` strictly behind `isFiroBComplete` instead of `Boolean(getAuthToken())` or either completed assessment, leaving authenticated CCA30-only users with `"Take Assessment -> /login"` in the header.
3. **Missing Backend Historical Attempts List:** `server/src/routes/cca30Routes.ts` provides `GET /api/cca30/attempts/latest` and `GET /api/cca30/attempts/:attemptId/results` but has no `GET /api/cca30/attempts` endpoint returning all historical attempts for the authenticated user.

### C. Internal Version Naming Exposed in Student UI
- `"CCA30 v2"`, `"CCA 30"`, and `"CareerCompass Custom Assessment (v2)"` appear in `DashboardPage.tsx`, `AssessmentHubPage.tsx`, `CustomQuestionPage.tsx`, `Cca30ResultsPage.tsx`, and `ProcessingPage.tsx`.
- Student-facing UI must standardize on **CCA30 Career Assessment** while keeping internal backend identifiers (`CCA30_V2`, `cca30-v2.0.0`) untouched.

---

## 2. File-by-File Required Changes

| File | Required Change |
|---|---|
| `server/src/routes/cca30Routes.ts` | Add `GET /api/cca30/attempts` (authenticated, owner-scoped) returning sorted historical attempt summaries (`_id`, `status`, `answeredCount`, `startedAt`, `submittedAt`, `updatedAt`, `topThreeCode`, top career titles) for dashboard & history. |
| `CareerCompass/src/services/cca30Service.ts` | Add `fetchCca30Attempts()` helper + `Cca30AttemptSummary` type; align user-facing error text to `CCA30 Career Assessment`. |
| `CareerCompass/src/components/Navbar.tsx` | Show `Dashboard` + `Assessment Hub` + `Log out` whenever authenticated (`Boolean(getAuthToken())` or `personalDetails.email`), independent of FIRO-B completion. |
| `CareerCompass/src/pages/DashboardPage.tsx` | Replace hardcoded `"Coming Soon"` and `"FIRO-B Complete"` with real backend-derived dual-assessment view: independent **CCA30 Career Assessment** card/summary (status, progress, RIASEC, aptitude, fields, top recommendations, View Results / Retake / Resume) + **FIRO-B Assessment** section (shown only when legitimately completed, with explicit `SYNTHETIC_PROTOTYPE_ONLY` formal report restriction note) + **Unified Assessment History**. |
| `CareerCompass/src/pages/AssessmentHubPage.tsx` | Standardize naming to **CCA30 Career Assessment**, show real progress (`X of 30`), allow resuming in-progress or viewing results / starting a new attempt (`?new=1`), and handle loading/error states cleanly. |
| `CareerCompass/src/pages/CustomQuestionPage.tsx` | Support `?new=1` query param -> `startOrResumeCca30Attempt(true)` for starting a second attempt cleanly from UI; replace student-facing `"CCA30 v2"` labels with `"CCA30 Career Assessment"`. |
| `CareerCompass/src/pages/Cca30ResultsPage.tsx` | Replace student-facing `"CCA30 v2"` heading/copy with `"CCA30 Career Assessment"`; preserve internal version/metadata badges and add link back to `/assessment` or retake. |
| `CareerCompass/src/pages/ProcessingPage.tsx` | Remove `"Coming Soon"` locked CCA30 block and replace with active `"Continue to CCA30 Career Assessment"` CTA -> `/assessment/custom`. |
| `CareerCompass/e2e/careercompass.e2e.spec.ts` | Update E2E selectors for standardized `"CCA30 Career Assessment"` naming and verify unified dashboard & historical attempt UI. |
