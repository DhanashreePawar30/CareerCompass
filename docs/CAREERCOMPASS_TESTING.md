# CareerCompass – Testing Documentation

## 1. Automated Test Suites
- **Backend (`server/src/tests/`):** Run with `cd server && npm test` (`tsx --test src/tests/*.test.ts`).
  - `phase1.test.ts` (14 tests): FIRO-B `0..9` validation, fail-closed release policy & middleware, 10-section report schema, CCA30 v1 contract checks, cluster ID coverage.
  - `cca30.test.ts` (6 tests): `CCA30_V2` 30-question structure, answer-key & scoring-code stripping, deterministic option shuffling, all response format validations, RIASEC 40:60 + `HAVENT_TRIED` + `<3` rating exclusion + data-quality flags, 11-cluster scoring & experience/dislike rules, all 10 aptitude keys & category bands, Q30 `UNDECIDED` handling, missing career metadata handling (`Unavailable`), and FIRO-B exclusion from initial ranking.
- **Frontend (`CareerCompass/tests/careerDatabase.test.ts`):** Run with `cd server && .\node_modules\.bin\tsx --test ..\CareerCompass\tests\careerDatabase.test.ts` (4 tests).

## 2. Typecheck & Lint Commands
- Backend: `cd server && npx tsc --noEmit`
- Frontend: `cd CareerCompass && npx tsc -b && npm run lint`
