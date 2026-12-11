# CareerCompass – Deployment & Environment Configuration

**Phase:** 7.1  
**Scope:** Required environment variables and startup safety checks for production and development deployments.

---

## 1. Required Production Environment Variables (`NODE_ENV=production`)

| Variable | Requirement | Enforcement |
|---|---|---|
| `NODE_ENV` | Set to `production` | Enables strict startup validation in `validateAuthConfigAtStartup()` and `validateDatabaseConfigAtStartup()`. |
| `MONGODB_URI` | Required persistent MongoDB connection string | `validateDatabaseConfigAtStartup()` throws if missing; `startServer()` awaits `connectDatabase()` and exits if `readyState !== 1`. In-memory `mongodb-memory-server` fallback is **disabled** in production. |
| `JWT_SECRET` | Required random secret (`>= 32` characters, not `your_jwt_secret_here`) | `validateAuthConfigAtStartup()` throws before `app.listen()` if missing, placeholder, or `< 32` chars. |
| `PORT` | Optional HTTP port (default `5000`) | Used by `app.listen(PORT)`. |
| `OPENAI_API_KEY` | Optional | Used only by legacy `/api/ai/firob-synthesis` (0–100); falls back to deterministic synthesis when unset. |
| `GEMINI_API_KEY` | Optional (not used in Phase 6/7.1) | Reserved for future authorized FIRO-B narrative generation when rules are verified. |

---

## 2. Development Mode (`NODE_ENV !== 'production'`)

- If `MONGODB_URI` is unset, `connectDatabase()` falls back to `mongodb-memory-server` (data is ephemeral and lost on restart).
- If `JWT_SECRET` is unset, `authService.ts` generates an ephemeral per-process 32-byte hex secret with a console warning.

---

## 3. Logging & Secret Hygiene

- Connection strings (`MONGODB_URI`) and `JWT_SECRET` are never logged or returned in `/api/health` or error responses.
- MongoDB connection logs print only `host:port/name` or error class name (`error.name`).
- `authService.ts` enforces `alg === 'HS256'`, `exp` expiration (`7` days TTL), and `scrypt` password hashing with unique 16-byte random salts.
