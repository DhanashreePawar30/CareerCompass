# CareerCompass – Phase 1 Architecture (Updated Phase 1.1)

> **Status:** Phase 1.1 Architectural Foundation (existing OpenAI & React/Express stack preserved; new Phase 2–8 modules defined at contract/boundary level only).

## 1. Existing vs. Target Architecture

```mermaid
flowchart LR
  subgraph Existing["Existing Implemented Components"]
    FE["React 19 + Vite SPA"] -->|"GET/PUT /api/users/:email/progress"| API["Express + TS Backend"]
    FE -->|"POST /api/ai/firob-synthesis (0-100 custom)"| API
    API --> DB[("MongoDB / MemoryServer")]
    API --> OAI["OpenAI Client (firoBSynthesisService)"]
  end

  subgraph Phase1Foundation["Phase 1.1 Foundation (Contracts, Models & Guards)"]
    API --> RP["releasePolicyService + requireFiroBReleasePolicy"]
    API --> SCH["Zod Contracts (FIRO-B 0..9, CCA30 11/11/8, Career)"]
    API --> GEMC["Gemini Provider Boundary (Contract Only)"]
  end

  subgraph FuturePhases["Future Phases (Pending Approval / Implementation)"]
    RP --> RM["FIRO-B 228-Rule Matcher (Phase 3)"]
    RM --> GEM["Gemini 10-Section Report (Phase 5)"]
    GEM --> PDF["HTML/PDF Renderer (Phase 6)"]
    FE --> CCA["CCA30 Assessment 11/11/8 (Phase 2)"]
    CCA --> ARCH["Decoupled Career Profile & Archetype (Phase 7)"]
  end
```

## 2. Backend Service & Middleware Boundaries (`server/src/`)
- `schemas/firoBContract.ts`: Strict `0..9` integer validation, derived metrics, release modes, and 10-section `report_contract` v2.1.0 Zod schema.
- `schemas/customAssessmentContract.ts`: CCA30 contract supporting **11 Career Interest + 11 Aptitude + 8 Work Preference** questions across all 5 response formats (`single_choice`, `select_two`, `most_least`, `aptitude_mcq`, `bipolar_4`), server-only `correctOptionId`, and `toPublicQuestion()`.
- `schemas/careerGuidanceContract.ts`: Separated Career Profile, Career Archetype (`derivedFrom: 'career_profile_without_firo_b'`), and Career Matching contracts.
- `services/firob/releasePolicyService.ts` & `middleware/firobReleaseGuard.ts`: Centralized fail-closed release policy (`SYNTHETIC_PROTOTYPE_ONLY`), `assertFiroBReleaseAllowed()`, and `requireFiroBReleasePolicy()` Express middleware for future FIRO-B `0..9` report routes.
- `services/ai/openaiClient.ts` & `firoBSynthesisService.ts`: Preserved existing OpenAI workflow (legacy 0–100 custom FIRO-B-style synthesis).
- `services/ai/geminiContract.ts`: Provider interface and env contract (`GEMINI_API_KEY`, `GEMINI_MODEL`) for future Phase 5 FIRO-B `0..9` reporting.
