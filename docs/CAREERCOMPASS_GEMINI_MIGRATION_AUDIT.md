# CareerCompass – Gemini Migration Audit (Phase 1 Read-Only)

**Audit Date:** 2026-12-11  
**Scope:** Complete repository inspection for OpenAI SDK usage, model configuration, prompts, Zod schemas, fallbacks, and frontend consumers.

---

## 1. Every OpenAI API Call & Consumer

| Layer | File | Usage |
|---|---|---|
| Backend SDK Dependency | `server/package.json` | `"openai": "^4.86.0"` |
| Backend Provider Client | `server/src/services/ai/openaiClient.ts` | `new OpenAI({ apiKey })`, `getOpenAIModel()` (`gpt-6-luna`), `isReasoningModel()`, `estimateCostUsd()` |
| Backend AI Service | `server/src/services/ai/firoBSynthesisService.ts` | Calls `openai.chat.completions.create({ model, messages, response_format: { type: 'json_object' } })` with `FIRO_B_SYSTEM_PROMPT` & `buildFiroBUserPrompt(input)` |
| Backend Route | `server/src/routes/aiRoutes.ts` | `POST /api/ai/firob-synthesis` calls `synthesizeFiroB(req.body)` |
| Backend Health Check | `server/src/index.ts` | `/api/health` reports `aiConfigured: isOpenAIConfigured()`, `aiModel: getOpenAIModel()` |
| Env Config | `server/.env.example`, `server/src/config/env.ts` | `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_REASONING_EFFORT` |
| Frontend Client | `CareerCompass/src/services/aiService.ts` | `fetchFiroBSynthesis()` calls `POST /api/ai/firob-synthesis`, checks `data.source !== 'openai'` |
| Frontend State | `CareerCompass/src/context/AssessmentContext.tsx` | Caches `firoBAiInsight` when `source === 'openai'` |

---

## 2. CCA30 & Official FIRO-B 0–9 Status

- **CCA30_V2:** Uses **zero** LLM/OpenAI calls (`cca30ScoringService.ts` and `cca30RecommendationService.ts` are 100% deterministic).
- **FIRO-B 0–9 Synthetic Report Pipeline (`firobReportPipelineService.ts`):** Uses `deterministic_template` by default because all `201` evaluable rules in `rules.json` are `DRAFT_REVIEW_REQUIRED` / `UNVERIFIED` / `BLOCKED`. `geminiContract.ts` defines the future boundary (`IGeminiReportService`).

---

## 3. Prompt, Validation & Fallback Structure

- **Prompts:** `FIRO_B_SYSTEM_PROMPT` and `buildFiroBUserPrompt(input)` in `server/src/services/ai/firoBPrompt.ts`.
- **Validation:** `FiroBSynthesisRequestSchema` (input) and `FiroBSynthesisResultSchema` (output) in `server/src/services/ai/firoBSchema.ts`.
- **Fallback:** `generateFiroBFallback(input)` in `server/src/services/ai/firoBFallback.ts` returns deterministic structured JSON with `source: 'fallback'` when the API key is missing, the provider errors, or Zod validation fails.
