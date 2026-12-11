# CareerCompass – Production Configuration Guide

**Date:** 2026-12-12  
**Template:** `server/.env.example` (never commit `server/.env`)

---

## 1. Environment Matrix

| Variable | Development | Automated Testing | Production (`NODE_ENV=production`) |
|---|---|---|---|
| `NODE_ENV` | `development` | `test` | `production` (required) |
| `PORT` | `5000` | Ephemeral (`0` or `5055`) | Host-assigned port |
| `CORS_ORIGIN` | Permissive when empty | `127.0.0.1` | Comma-separated exact HTTPS frontend origin(s) (required for browser calls) |
| `JWT_SECRET` | Ephemeral dev fallback with warning | Ephemeral or test secret | **Required `>= 32` chars**, non-placeholder; startup aborts if missing/weak |
| `MONGODB_URI` | Optional (`mongodb-memory-server` fallback) | `mongodb-memory-server` | **Required** persistent MongoDB URI; startup aborts if missing or unreachable |
| `AI_ENABLED` | `false` / `true` | `false` / mocked | `false` or `true` (enforces Gemini key & model at startup when `true`) |
| `GEMINI_API_KEY` | Placeholder or local dev key | Mocked in tests | Secret Manager / env var (backend only; never bundled into frontend) |
| `GEMINI_MODEL` | e.g. `gemini-2.5-flash` | Mocked | Configured model ID (cost-effective structured JSON model) |
| `GEMINI_TIMEOUT_MS` | `20000` | `10`–`20000` | `20000` |

---

## 2. Startup Validation Guarantees

- `validateAuthConfigAtStartup()` (`authService.ts`) throws before `app.listen()` if `NODE_ENV=production` and `JWT_SECRET` is unset, placeholder, or `< 32` chars.
- `validateDatabaseConfigAtStartup()` (`db.ts`) throws before `app.listen()` if `NODE_ENV=production` and `MONGODB_URI` is unset, and `startServer()` awaits `connectDatabase()` before accepting traffic.
- `validateGeminiConfigAtStartup()` (`geminiClient.ts`) throws if `AI_ENABLED=true` and `GEMINI_API_KEY` or `GEMINI_MODEL` is unset.
- Frontend (`CareerCompass/src/`) contains zero `GEMINI_API_KEY`, `JWT_SECRET`, or `MONGODB_URI` values.
