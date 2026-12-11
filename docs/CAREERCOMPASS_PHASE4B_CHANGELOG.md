# CareerCompass – Phase 4B & 4B.1 Changelog

## Phase 4B.1 Governance Update
- Replaced ambiguous `APPROVED` status with explicit `PROTOTYPE_ACTIVE` | `PENDING_EXPERT_REVIEW` | `EXPERT_APPROVED` lifecycle.
- Added `reviewedBy`, `reviewerCredentials`, and `reviewedAt` validation (enforced by `CareerMetadataEntrySchema` for `EXPERT_APPROVED`).
- Migrated all 21 active records to `PROTOTYPE_ACTIVE` (0 `EXPERT_APPROVED` until real expert sign-off).
- Updated `cca30RecommendationService.ts` and `Cca30ResultsPage.tsx` to label `PROTOTYPE_ACTIVE` vs `EXPERT_APPROVED` and flag unverified qualification sources.

## Phase 4B Changes

## Modified
- `server/src/data/cca30/v2/careerMetadata.ts`:
  - Upgraded `CareerMetadataEntry` to `cca30-careers-v2.1.0` (`workSettings[]`, `secondaryClusters[]`, `metadataReviewStatus`, `reviewNotes`, `sourceReferences`) + Zod `CareerMetadataEntrySchema` & `validateCareerCatalogue()`.
  - Split 6 bundled records into 13 individual `APPROVED` records and added `LEGACY_CAREER_ID_MAP` + `resolveCareerIds()`.
  - Fixed `architect` (`workSettings`), `physiotherapist` (`reviewNotes`), `research-scientist` (science/maths streams & lab setting), and `software-developer` (BCA/MCA routes).
  - Kept `workValues` unavailable on `hospitality-manager`, `event-manager`, `sports-manager` pending expert review.
  - Added 23 `PENDING_EXPERT_REVIEW` candidate records across underrepresented clusters.
- `server/src/services/cca30/cca30RecommendationService.ts`:
  - Added `APPROVED`-only filtering (`includePendingReview = false`), multi-`workSettings` matching, and multi-`secondaryClusters` matching.
- `CareerCompass/src/services/cca30Service.ts` & `CareerCompass/src/pages/Cca30ResultsPage.tsx`:
  - Added `secondaryClusters` / `secondaryClusterNames` display with backward compatibility for historical `secondaryClusterName`.
- `server/src/tests/cca30.test.ts` — Updated missing-`workValues` check from `hospitality-sports-manager` to `hospitality-manager`.

## Created
- `server/src/tests/cca30Phase4B.test.ts` — 6 catalogue integrity, legacy mapping, multi-setting/cluster, pending-exclusion, and historical MongoDB compatibility tests.
- `docs/CAREERCOMPASS_CAREER_METADATA.md`, `docs/CAREERCOMPASS_PHASE4B_CHANGELOG.md`, `docs/CAREERCOMPASS_CAREER_REVIEW_CHECKLIST.md`.
