# CareerCompass – Operational Readiness & Runbook

**Date:** 2026-12-12

---

## 1. Health Checks & Monitoring

- **Health Endpoint:** `GET /api/health` returns `{ status: 'ok' | 'degraded', aiConfigured, aiModel, database: 'connected' | 'disconnected' }` without secrets.
- **Monitoring Targets:** HTTP `5xx` rate, DB disconnect events (`[Database] MongoDB disconnected`), HTTP `429` rate-limit spikes, and Gemini failure/fallback ratios (`[Gemini Client] Request failed (<reason>)`).
- **Log Hygiene:** Never log `req.body`, `Authorization` headers, `MONGODB_URI`, `JWT_SECRET`, or `GEMINI_API_KEY`.

---

## 2. Failure & Incident Procedures

| Failure Scenario | Built-In Behaviour | Operator Action |
|---|---|---|
| **MongoDB Unavailable** | Non-health routes return `503 Database unavailable` (`bufferCommands: false`); production startup aborts if DB fails. | Verify Atlas/Mongo network & credentials; trigger DB failover/restore. |
| **Gemini Outage / Timeout / 429** | `generateGeminiJson()` classifies error (`timeout`, `rate_limited`, `invalid_api_key`) and serves deterministic fallback (`source: 'fallback'`). | Inspect `GEMINI_API_KEY` quota/billing; CCA30 remains 100% unaffected. |
| **Suspected Auth Compromise** | Short-circuit tokens by rotating `JWT_SECRET` (invalidates all active `7d` sessions). | Rotate `JWT_SECRET`, audit logs, notify institutional coordinator. |
| **Rollback Strategy** | Keep previous Docker/release tag + pre-migration MongoDB snapshot (`CustomAssessmentAttempt` preserves `questionBankVersion` & `scoringAlgorithmVersion`). | Revert application deployment tag; verify `/api/health` returns `200 ok`. |
