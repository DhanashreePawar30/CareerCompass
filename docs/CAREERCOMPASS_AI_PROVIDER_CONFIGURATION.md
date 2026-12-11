# CareerCompass – AI Provider Configuration

**File:** `server/.env.example` (never commit `server/.env`)

---

## Required Environment Variables

| Variable | Description | Example Placeholder |
|---|---|---|
| `AI_ENABLED` | Set to `true` to enforce Gemini config at startup | `false` |
| `GEMINI_API_KEY` | Google Gemini API key (backend only, never sent to frontend) | `your_gemini_api_key` |
| `GEMINI_MODEL` | Gemini model ID (no hardcoded model in code) | `your_selected_model` |
| `GEMINI_TIMEOUT_MS` | Optional request timeout in milliseconds (default `20000`) | `20000` |

## Security & Secret Hygiene

- `GEMINI_API_KEY` is never logged in startup banners, error messages, or `/api/health`.
- Frontend code (`CareerCompass/src/`) never reads or receives `GEMINI_API_KEY`.
- When `AI_ENABLED` is `false` (or unset) and `GEMINI_API_KEY` / `GEMINI_MODEL` are unconfigured, `POST /api/ai/firob-synthesis` serves the deterministic fallback (`source: 'fallback'`).
