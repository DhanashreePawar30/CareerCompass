# CareerCompass – AI Architecture

## 1. Dual-Provider Boundary
| Responsibility | OpenAI (Existing — Preserved) | Gemini (Phase 5 — Contract Only) | Deterministic Backend |
|---|---|---|---|
| **Purpose** | Dashboard / career synthesis (`POST /api/ai/firob-synthesis`) | 10-section FIRO-B report (`report_contract` v2.1.0) | Validation, scoring, rule matching, release gate, ranking |
| **Files** | `openaiClient.ts`, `firoBSynthesisService.ts`, `firoBPrompt.ts`, `firoBSchema.ts`, `firoBFallback.ts` | `geminiContract.ts` (service implementation in Phase 5) | `firoBContract.ts`, `releasePolicyService.ts` |
| **Env Vars** | `OPENAI_API_KEY`, `OPENAI_MODEL` | `GEMINI_API_KEY`, `GEMINI_MODEL` | `MONGODB_URI`, `PORT` |

## 2. Strict AI Guardrails
- Neither OpenAI nor Gemini may calculate official FIRO-B scores, alter totals, evaluate rule thresholds, assign career rankings, or bypass `releasePolicyService`.
- Gemini output must conform to `FiroBReportContractSchema` (10 required sections) and use tentative, non-diagnostic language.
