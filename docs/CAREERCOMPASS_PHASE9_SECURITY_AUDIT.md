# CareerCompass – Phase 9 Security Audit

**Date:** 2026-12-12  
**Status:** Hardened for Internal Synthetic Testing; Remaining Pilot Risks Documented Below

---

## 1. Audited Controls

| Control | Implementation | Status |
|---|---|---|
| **JWT Signing & Algorithm** | `HS256` enforced in `verifyAuthToken()`, `7`-day `exp` TTL, `timingSafeEqual` signature comparison. | **PASS** |
| **Password Storage** | `scryptSync` with unique 16-byte random hex salt per user and `timingSafeEqual` verification. | **PASS** |
| **Endpoint Auth & Ownership** | `requireAuth` + strict owner checks across `/api/auth/me`, `/api/users/:email/progress`, `/api/cca30/attempts*`, all `8` `/api/assessment/*` routes, and `POST /api/ai/firob-synthesis`. | **PASS** |
| **Anti-Spoofing & ObjectId Checks** | Ignores `X-User-Email` and `req.body.userId`; validates `mongoose.isValidObjectId` (`400`/`404`). | **PASS** |
| **Rate Limiting** | `createRateLimiter` on `/api/auth/*` (`30/15m`), `/api/cca30/attempts` (`20/15m`), `/responses` (`120/15m`), `/submit` (`15/15m`), `/api/ai/firob-synthesis` (`20/15m`). | **PASS WITH CONCERNS** |
| **CORS** | Origin whitelist via `CORS_ORIGIN` in `server/src/index.ts`; blocks non-whitelisted browser origins in `production`. | **PASS** |
| **AI & FIRO-B Guardrails** | `GEMINI_API_KEY` server-only; `requireFiroBReleasePolicy()` enforces `SYNTHETIC_PROTOTYPE_ONLY` (`403` on `PARTICIPANT_RELEASE`). | **PASS** |
| **Log & Error Hygiene** | Connection strings, passwords, JWTs, and API keys are never logged or returned in API errors. | **PASS** |

---

## 2. Unresolved Security Risks (Documented Before Real Pilot)

1. **`localStorage` JWT Storage (`CareerCompass/src/services/authService.ts`):** Vulnerable to XSS token exfiltration compared to `HttpOnly; Secure; SameSite=Lax` cookies with CSRF protection.
2. **In-Memory Rate Limiter:** Process-local `Map` resets on restart and does not coordinate across multiple backend replicas.
3. **NPM Dependency Audit:** Offline `npm audit` against external advisory feeds could not run in sandboxed mode (`npm audit` should be run in CI/networked release pipeline prior to deployment).
