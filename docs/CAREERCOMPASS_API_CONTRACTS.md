# CareerCompass – API Contracts (Updated Phase 1.1)

## 1. Existing Active Endpoints (Preserved)
- `GET /api/health` — Service, OpenAI, and MongoDB health status.
- `GET /api/users/:email/progress` — Load `UserProgress` snapshot. *(Note: Auth/ownership middleware pending security phase.)*
- `PUT /api/users/:email/progress` — Upsert `UserProgress` snapshot (`ProgressBodySchema`).
- `POST /api/ai/firob-synthesis` — Legacy OpenAI + fallback synthesis for CareerCompass custom 0–100 scores (distinct from the future official FIRO-B 0–9 report pipeline).

## 2. Proposed Phase 2–6 Endpoints & Enforcement Points
### Custom 30-Question Assessment (CCA30 v2 — Implemented)
- `GET /api/cca30/questions` — Returns participant-safe 30 questions (`getPublicCca30Questions`; strips `correctOptionId` and internal scoring codes, supports `?seed=...` shuffling).
- `POST /api/cca30/attempts` — Start new or resume `in_progress` `CCA30_V2` attempt.
- `GET /api/cca30/attempts/latest?studentRef=...` — Retrieve latest attempt for a student.
- `GET /api/cca30/attempts/:attemptId` — Retrieve attempt (checks `X-User-Email` ownership when provided).
- `PUT /api/cca30/attempts/:attemptId/responses` — Save partial responses + profile intake.
- `POST /api/cca30/attempts/:attemptId/submit` — Validate all 30 responses + profile intake, compute deterministic RIASEC/Field/Aptitude/Preference scores and explainable recommendations, and persist separately from raw answers.
- `GET /api/cca30/attempts/:attemptId/results` — Retrieve scored results & recommendations.

### FIRO-B 0–9 Rule Matching & Report Pipeline (Phase 3–6)
**Mandatory Enforcement:** Every FIRO-B `0..9` matching, report-generation, and report-download route MUST attach `requireFiroBReleasePolicy()` (`server/src/middleware/firobReleaseGuard.ts`) and/or call `assertFiroBReleaseAllowed()` (`server/src/services/firob/releasePolicyService.ts`), returning HTTP `403` (`FIRO_B_PARTICIPANT_RELEASE_BLOCKED`) if `PARTICIPANT_RELEASE` is requested while any of the 5 approval gates is unmet.
- `POST /api/firob/assessments` — Validate strict `0..9` integer six-score input (`FiroBScoreSubmissionSchema`).
- `POST /api/firob/match` — Run deterministic 228-rule matcher + release policy guard.
- `POST /api/firob/reports/generate` — Generate & validate 10-section `FiroBReportContract` via Gemini (or prototype fallback), guarded by `requireFiroBReleasePolicy()`.
- `GET /api/firob/reports/:reportId` & `GET /api/firob/reports/:reportId/pdf` — Authenticated student-owned report & PDF download, guarded by `requireFiroBReleasePolicy()`.
