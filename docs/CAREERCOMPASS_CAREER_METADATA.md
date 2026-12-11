# CareerCompass – Career Metadata (`cca30-careers-v2.1.0`)

## 1. Review Lifecycle (`MetadataReviewStatus`)
- **`PROTOTYPE_ACTIVE` (`21` records):** Available for prototype recommendations without implying external expert validation.
- **`PENDING_EXPERT_REVIEW` (`23` records):** Excluded from normal student recommendations until reviewed.
- **`EXPERT_APPROVED` (`0` records currently):** Reserved for records formally reviewed and signed off with non-empty `reviewedBy`, `reviewerCredentials`, and valid `reviewedAt` ISO date.

## 2. Updated Schema (`server/src/data/cca30/v2/careerMetadata.ts`)
- `workSettings: WorkSettingCode[]`
- `secondaryClusters: ClusterCode[]`
- `metadataReviewStatus: 'PROTOTYPE_ACTIVE' | 'PENDING_EXPERT_REVIEW' | 'EXPERT_APPROVED'`
- `reviewedBy?`, `reviewerCredentials?`, `reviewedAt?`, `reviewNotes?`, `sourceReferences?`
- Backward-compatible legacy helpers: `LEGACY_CAREER_ID_MAP`, `resolveCareerIds()`, `normalizeWorkSettings()`, `normalizeSecondaryClusters()`.

## 3. Old-to-New Legacy Career ID Mappings
| Legacy Bundled ID | Replacement `PROTOTYPE_ACTIVE` IDs |
|---|---|
| `chartered-accountant-analyst` | `chartered-accountant`, `corporate-financial-analyst` |
| `lawyer-policy-analyst` | `lawyer`, `public-policy-analyst` |
| `educator-counsellor` | `school-teacher`, `school-counsellor` |
| `veterinary-agricultural-scientist` | `agricultural-scientist`, `veterinarian` |
| `hospitality-sports-manager` | `hospitality-manager`, `event-manager`, `sports-manager` |
| `skilled-trades-aviation-tech` | `electrical-technician`, `aviation-maintenance-engineer` |
