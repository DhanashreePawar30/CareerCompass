# CareerCompass – Database Readiness Report

**Date:** 2026-12-12  
**Engine:** MongoDB via Mongoose (`server/src/config/db.ts` & `server/src/models/index.ts`)

---

## 1. Persistence & Schema Integrity

- **Disabled Buffering:** `mongoose.set('bufferCommands', false)` + route-level `readyState !== 1` guard returning `503 Database unavailable`.
- **Production Enforcement:** `NODE_ENV=production` disables `mongodb-memory-server` fallback and requires `connectDatabase()` to succeed before `app.listen()`.
- **Graceful Shutdown:** `SIGINT` and `SIGTERM` handlers in `server/src/index.ts` close the HTTP server and `mongoose.connection.close()`.
- **Indexes & Ownership:**
  - `User.email` (`unique: true`).
  - `UserProgress.email` (`unique: true`).
  - `CustomAssessmentAttempt` partial unique index `{ studentRef: 1, assessmentVersion: 1, status: 1 }` (`status: 'in_progress'`) + atomic `findOneAndUpdate(..., { $setOnInsert })` preventing React `StrictMode` duplicate attempt creation.
  - `FiroBRuleMatch` unique index `{ assessmentId: 1, matcherVersion: 1 }`.
  - `FiroBReport` unique index `{ studentRef: 1, ruleMatchId: 1, revision: 1 }` when `ruleMatchId != null`.

---

## 2. Cross-User Isolation, Autosave & History Preservation

- All `/api/cca30/attempts*`, `/api/users/:email/progress`, and `/api/assessment/*` routes enforce `requireAuth` and strict owner checks (`403` on cross-user access).
- Scored CCA30 attempts (`status === 'scored'`) are immutable (`409` on overwrite/resubmit); historical attempts remain readable via `GET /api/cca30/attempts/:attemptId/results`.
- `PUT /api/cca30/attempts/:attemptId/responses` explicitly calls `markModified('rawResponses')` and `markModified('profileIntake')`.

---

## 3. Backup & Recovery Strategy (Operational Prerequisite)

- Production host must enable automated daily MongoDB snapshots + Point-in-Time Recovery (Atlas Continuous Backup or `mongodump` encrypted archive) and verify restore drills before pilot launch.
