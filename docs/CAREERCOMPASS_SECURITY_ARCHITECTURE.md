# CareerCompass – Security Architecture & Pre-Pilot Notes

## 1. Authentication & Environment Configuration
- **Password Hashing:** `scrypt` (`crypto.scryptSync`, 64-byte key) with unique 16-byte random salt per user and `crypto.timingSafeEqual` verification (`server/src/services/auth/authService.ts`).
- **JWT Verification:** HS256 HMAC-SHA256 (`verifyAuthToken`) explicitly asserts `header.alg === 'HS256'`, verifies signature with `timingSafeEqual`, and checks `exp`.
- **Production `JWT_SECRET` Enforcement:** `validateAuthConfigAtStartup()` (called in `server/src/index.ts`) throws a fatal startup error when `NODE_ENV=production` and `JWT_SECRET` is missing, placeholder, or shorter than 32 characters. In development, an ephemeral per-process secret is generated with a warning if unset. Never expose `JWT_SECRET` to the frontend.

## 2. Protected Endpoints
- **CCA30 (`server/src/routes/cca30Routes.ts`):** All student-specific endpoints require `requireAuth` (`401` if unauthenticated) and verify `attempt.studentRef === req.authUser.email` (`403` on cross-student access).
- **User Progress (`server/src/routes/userRoutes.ts`):** `GET/PUT /api/users/:email/progress` now require `requireAuth` and verify `req.authUser.email === email` (`401` / `403`).

## 3. Token Storage Evaluation (`CareerCompass/src/services/authService.ts`)
- **Current Approach:** JWT is stored in `localStorage` (`cc_auth_token`) and sent via `Authorization: Bearer <token>`.
- **Risk:** Any Cross-Site Scripting (XSS) vulnerability on the origin could read `localStorage` and exfiltrate the token.
- **Recommended Production Migration:** Migrate to **`HttpOnly; Secure; SameSite=Lax`** cookies issued by `/api/auth/login` and `/api/auth/register`, paired with an anti-CSRF double-submit/synchronizer token (or custom header check) on state-changing requests.

## 4. Rate-Limiting Architecture (`server/src/middleware/rateLimit.ts`)
- **Current Scope:** In-memory fixed-window limiter keyed by `req.authUser.email || req.ip`, protecting `/api/auth/*`, `/api/cca30/attempts`, `/responses`, and `/submit` on a **single Node.js instance**.
- **Limitations:** Counters reset on server restart and are **not shared** across multiple backend replicas.
- **Multi-Instance / Proxy Requirements:** Before horizontal scaling or deploying behind a reverse proxy (Nginx, Cloudflare, AWS ALB), configure `app.set('trust proxy', 1)` in `server/src/index.ts` so `req.ip` reflects the real client IP, and replace the in-memory `Map` with a shared Redis store (e.g., `rate-limit-redis` / Redis `INCR` + `EXPIRE`).
