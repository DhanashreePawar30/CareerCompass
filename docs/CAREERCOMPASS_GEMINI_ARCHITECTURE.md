# CareerCompass – Gemini Provider Architecture

**SDK:** `@google/genai` (backend only)  
**Primary Client:** `server/src/services/ai/geminiClient.ts`

---

## 1. Provider Responsibilities (`geminiClient.ts`)

- Reads `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_TIMEOUT_MS` from environment variables (no hardcoded keys or model names).
- `validateGeminiConfigAtStartup()`: Fails fast when `AI_ENABLED=true` and `GEMINI_API_KEY` or `GEMINI_MODEL` is missing or a placeholder.
- `generateGeminiJson<T>()`: Calls `ai.models.generateContent` with `systemInstruction`, `responseMimeType: 'application/json'`, timeout protection (`Promise.race`), error classification (`gemini_not_configured`, `invalid_api_key`, `rate_limited`, `timeout`, `empty_response`, `invalid_json`, `invalid_ai_output`, `gemini_error`), and Zod validation.

---

## 2. System Boundaries

- **Legacy FIRO-B 0–100 Synthesis (`POST /api/ai/firob-synthesis`):** Migrated from OpenAI to `geminiClient.ts` (`source: 'gemini'` on success; deterministic `generateFiroBFallback` on failure/unconfigured).
- **CCA30_V2:** 100% deterministic scoring and recommendations; zero LLM calls.
- **FIRO-B 0–9 Synthetic Report Pipeline:** Uses `deterministic_template` by default because all `201` evaluable rules in `rules.json` remain unverified drafts under `SYNTHETIC_PROTOTYPE_ONLY`.
