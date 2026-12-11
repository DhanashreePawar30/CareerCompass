# CareerCompass – Phase 9 Deployment Architecture

**Date:** 2026-12-12  
**Release Policy:** `SYNTHETIC_PROTOTYPE_ONLY` (Participant FIRO-B release remains `BLOCKED`)

---

## 1. System Components

| Tier | Technology | Responsibilities |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS + Recharts | Student registration/login, dashboard, assessment hub, 30-question CCA30_V2 wizard, results & history views. Proxies `/api/*` via Vite dev server (`vite.config.ts`) or reverse proxy in production. |
| **Backend API** | Node.js + Express 4 + TypeScript + Zod | JWT auth (`scrypt` + `HS256`), rate limiting, CCA30_V2 server-side validation/scoring/recommendations, legacy `/api/assessment/*` & `/api/users/*`, Gemini proxy (`@google/genai`), and internal FIRO-B `0–9` engine. |
| **Database** | MongoDB + Mongoose (`bufferCommands: false`) | Persistent storage for `User`, `UserProgress`, `CustomAssessmentAttempt`, `AssessmentSession`, `FiroBAuthorizedAssessment`, `FiroBRuleMatch`, `FiroBReport`. |
| **AI Provider** | Google Gemini (`@google/genai`) | Used solely by `POST /api/ai/firob-synthesis` (custom `0–100` synthesis) with deterministic fallback; never used in CCA30 scoring or unverified `0–9` FIRO-B rules. |

---

## 2. API Communication & Auth Flow

1. Client posts credentials to `/api/auth/register` or `/api/auth/login` -> server verifies `scrypt` hash and issues signed `HS256` JWT (`7` day TTL).
2. Protected API calls send `Authorization: Bearer <token>`; `requireAuth` derives `userId` and `email` exclusively from the verified JWT.
3. All DB routes fail fast with `503` if `mongoose.connection.readyState !== 1`.

---

## 3. Deployment Dependencies & Potential Bottlenecks

- **Dependencies:** Node.js `>= 20`, reachable MongoDB instance (`MONGODB_URI`), optional outbound HTTPS to Google Gemini (`AI_ENABLED=true`).
- **Bottlenecks / Scaling Notes:**
  - `rateLimit.ts` uses an in-memory `Map` (single-instance only; replace with Redis store before horizontal scaling).
  - Express `trust proxy` should be configured if hosted behind Nginx/Cloudflare/ALB so `req.ip` reflects client IPs accurately.
