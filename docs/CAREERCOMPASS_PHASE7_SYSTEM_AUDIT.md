# CareerCompass – Phase 7 Unified System Architecture Audit (Read-Only)

**Audit Date:** 2026-12-11  
**Scope:** Complete frontend (`CareerCompass/`) and backend (`server/`) inspection without source-code modifications.

---

## 1. Frontend Architecture (`CareerCompass/src/`)

### Routes (`App.tsx`)
| Route | Page Component | Purpose & Status |
|---|---|---|
| `/` | `LandingPage.tsx` | Public entry page. |
| `/how-it-works` | `HowItWorksPage.tsx` | Informational overview. |
| `/login` | `LoginPage.tsx` | Local email/password sign-in via `/api/auth/login`. |
| `/register` | `RegisterPage.tsx` | Local registration via `/api/auth/register`. |
| `/profile` | `ProfilePage.tsx` | Personal & academic profile management. |
| `/assessment` | `AssessmentHubPage.tsx` | Hub launching FIRO-B (legacy) and CCA30_V2 assessments. |
| `/assessment/firo-b` | `FiroBQuestionPage.tsx` | Legacy 54-item custom 0–100 FIRO-B-style questionnaire (separate from official 0–9 FIRO-B rulebook). |
| `/assessment/custom` | `CustomQuestionPage.tsx` | CCA30_V2 30-question flow with profile intake, all 6 response formats, partial `select_two` persistence, debounced saving, auto-resume to first unanswered question, and review/submit. |
| `/assessment/cca30-results/:attemptId` | `Cca30ResultsPage.tsx` | Renders CCA30_V2 results, `PROTOTYPE_ACTIVE` vs `EXPERT_APPROVED` labels, unverified qualification notices, and missing-metadata disclosures. |
| `/assessment/complete` | `ProcessingPage.tsx` | Legacy processing view. |
| `/assessment/unlock` | `UnlockProfilePage.tsx` | Legacy unlock view. |
| `/dashboard` | `DashboardPage.tsx` | Student dashboard. |
| `/dashboard/recommendations` | `RecommendationsPage.tsx` | Legacy recommendation list (paired with `AssessmentContext.tsx` and `careerDatabase.ts`). |
| `/explorer/:id` | `CareerDetailsPage.tsx` | Career details view. |

### Identified Legacy / Duplicate / Disconnected Frontend Areas
1. **Dual Assessment Systems Coexisting:** `FiroBQuestionPage.tsx` + `firoBScoring.ts` (54-item, 1–6 scale normalized 0–100) coexists with the new `0–9` FIRO-B rule-matching/report architecture (which intentionally has no public frontend UI yet due to `SYNTHETIC_PROTOTYPE_ONLY`).
2. **Legacy Recommendations vs CCA30 Results:** `RecommendationsPage.tsx` / `AssessmentContext.tsx` / `careerDatabase.ts` (5 legacy clusters) coexist alongside `Cca30ResultsPage.tsx` (11 CCA30_V2 clusters and 44 career metadata records).
3. **Token Storage:** `CareerCompass/src/services/authService.ts` stores the JWT in `localStorage` (`cc_auth_token`), which is functional for the prototype but carries XSS exposure risk compared to `HttpOnly`, `Secure`, `SameSite` cookies.

---

## 2. Backend Architecture (`server/src/`)

### Route Inventory (`server/src/index.ts`)
| Mount | File | Auth & Security Status |
|---|---|---|
| `/api/auth` | `authRoutes.ts` | `POST /register`, `POST /login` (scrypt + random 16-byte salt, rate-limited 30/15m), `GET /me` (`requireAuth`). |
| `/api/cca30` | `cca30Routes.ts` | `GET /questions` (public, strips answer keys); all `/attempts*` routes protected by `requireAuth`, strict `studentRef === req.authUser.email` ownership, `mongoose.isValidObjectId`, rate limits (start 20/15m, save 120/15m, submit 15/15m), and `status === 'scored'` immutability (`409`). |
| `/api/users` | `userRoutes.ts` | `GET/PUT /:email/progress` protected by `requireAuth` and `req.authUser.email === email` (`403` on cross-user access). |
| `/api/assessment` | `assessmentRoutes.ts` | **Unauthenticated legacy routes** (`/session`, `/profile`, `/firo-b/scores`, `/trait-scores`, `/archetype`, `/recommendations`, `/results/:sessionId`). No `requireAuth`, no ownership check, no `isValidObjectId` check. |
| `/api/ai` | `aiRoutes.ts` | `POST /firob-synthesis` (legacy 0–100 OpenAI synthesis with deterministic fallback). Optional header logging; unauthenticated. |
| `/api/health` | `index.ts` | Public health check reporting DB connectivity and OpenAI configuration state (no secrets exposed). |

### Core Services & Models
- **CCA30_V2 (`server/src/services/cca30/` & `server/src/data/cca30/v2/`):** 30-question bank (`12/5/10/3`), strict validation, deterministic RIASEC (40:60 pick-one/rating), 11-cluster field scoring, 10-item aptitude scoring, work preferences, and 44-record career catalogue (`21` `PROTOTYPE_ACTIVE`, `23` `PENDING_EXPERT_REVIEW`, `0` `EXPERT_APPROVED`).
- **FIRO-B 0–9 Engine (`server/src/services/firob/`):** `firobValidationService.ts`, `firobMetricsService.ts`, `firobRuleLoader.ts` (`228` rules), `firobRuleMatcher.ts` (`260/260` Python parity), `releasePolicyService.ts` (`SYNTHETIC_PROTOTYPE_ONLY`), and `firobReportPipelineService.ts` (11-section deterministic synthetic report + AI validation guardrails).
- **Database (`server/src/config/db.ts` & `models/index.ts`):** Uses `MONGODB_URI` when set; otherwise falls back to `mongodb-memory-server` (ephemeral in-memory storage lost on server restart). Note: `findOneAndUpdate(..., { new: true })` emits a Mongoose deprecation warning (`returnDocument: 'after'` recommended).

---

## 3. Incomplete, Disconnected, or Legacy Items Found
1. **Unauthenticated Legacy `/api/assessment/*` Routes:** Still mounted in `server/src/index.ts` without `requireAuth` or `isValidObjectId`.
2. **In-Memory Rate Limiter:** `rateLimit.ts` stores buckets in a process-local `Map` (resets on restart; not shared across multiple instances; trusts `req.ip` without `trust proxy` configuration).
3. **Ephemeral Dev DB Fallback:** `mongodb-memory-server` loses all data on restart if `MONGODB_URI` is unset.
4. **Live Browser Verification Blocker:** Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment, leaving live browser UI/responsive flows `NOT VERIFIED`.
5. **Unverified Career & Rule Metadata:** All `21` active CCA30 careers are `PROTOTYPE_ACTIVE` (`0` `EXPERT_APPROVED`), and all `201` evaluable FIRO-B rules in `rules.json` are `DRAFT_REVIEW_REQUIRED` / `UNVERIFIED` / `BLOCKED`.
