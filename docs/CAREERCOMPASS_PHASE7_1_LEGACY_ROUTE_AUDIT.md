# CareerCompass – Phase 7.1 Legacy Route Audit (`/api/assessment/*`)

**Audit Date:** 2026-12-11  
**Target File:** `server/src/routes/assessmentRoutes.ts` (mounted at `/api/assessment` in `server/src/index.ts`)

---

## 1. Frontend & Backend Consumer Check

- **Frontend (`CareerCompass/src/`):** `0` references to `/api/assessment` found across all `.ts` and `.tsx` files. Active frontend flows use `/api/auth/*`, `/api/users/:email/progress`, `/api/cca30/*`, and `/api/ai/firob-synthesis`.
- **Backend:** `assessmentRoutes.ts` is mounted in `server/src/index.ts` (`app.use('/api/assessment', assessmentRoutes)`). No other backend service calls it.

---

## 2. Endpoint-by-Endpoint Inventory (Before Phase 7.1 Hardening)

| Method | Path | Previous Auth | Request Schema / Inputs | Response | DB Operations |
|---|---|---|---|---|---|
| `POST` | `/api/assessment/session` | None | `{ userId? }` (client-supplied) | `201` `AssessmentSession` | `AssessmentSession.create(...)` |
| `GET` | `/api/assessment/session/:token` | None | `:token` path param | `200` `AssessmentSession` / `404` | `AssessmentSession.findOne({ sessionToken })` |
| `POST` | `/api/assessment/profile` | None | Raw `req.body` | `201` `StudentProfile` | `StudentProfile.create(req.body)` |
| `POST` | `/api/assessment/firo-b/scores` | None | `{ sessionId, eiScore, wiScore, ecScore, wcScore, eaScore, waScore }` | `201` `FiroBScore` | `FiroBScore.findOneAndUpdate`, `AssessmentSession.findByIdAndUpdate` |
| `POST` | `/api/assessment/trait-scores` | None | `{ sessionId, analytical, technical, creative, leadership, people }` | `201` `TraitScore` | `TraitScore.findOneAndUpdate`, `AssessmentSession.findByIdAndUpdate` |
| `POST` | `/api/assessment/archetype` | None | `{ sessionId, archetypeId, ... }` | `201` `UserArchetypeResult` | `UserArchetypeResult.findOneAndUpdate` |
| `POST` | `/api/assessment/recommendations` | None | `{ sessionId, recommendations[] }` | `201` `{ message, count }` | `UserCareerRecommendation.bulkWrite`, `AssessmentSession.findByIdAndUpdate` |
| `GET` | `/api/assessment/results/:sessionId` | None | `:sessionId` path param | `200` aggregated session results / `404` | Parallel queries on `AssessmentSession`, `FiroBScore`, `TraitScore`, `UserArchetypeResult`, `UserCareerRecommendation` |

---

## 3. Security Gaps Identified

1. **Missing Authentication:** None of the 8 endpoints used `requireAuth`.
2. **Missing Ownership Enforcement:** Any caller could read or overwrite any `sessionId` or `sessionToken`.
3. **Spoofable `userId`:** `POST /session` and `POST /profile` accepted `req.body.userId` directly.
4. **Missing ObjectId Validation:** Malformed `sessionId` values caused Mongoose `CastError` -> HTTP 500 instead of HTTP 400.
5. **Decision:** Preserve the 8 legacy endpoints for backward compatibility while locking all of them behind `requireAuth`, strict JWT-derived `userId` ownership, `mongoose.isValidObjectId` checks (`400`/`404`/`403`), and Zod request validation.
