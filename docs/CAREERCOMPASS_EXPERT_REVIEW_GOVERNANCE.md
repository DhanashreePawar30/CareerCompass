# CareerCompass Expert Review Governance Specification

**Date:** 2026-12-12  
**Enforced In Code:** `server/src/services/governance/expertReviewGovernanceService.ts` & `server/src/data/cca30/v2/careerMetadata.ts`

---

## 1. Reviewer Qualification & Independence Standards

| Domain | Minimum Qualification |
|---|---|
| **Career Metadata (`EXPERT_APPROVED`)** | Certified Career Counsellor, Industrial/Organizational Psychologist, or accredited subject/regulatory specialist in Indian higher-education & licensing pathways. |
| **CCA30 Content & Scoring** | Psychometrician / Assessment Specialist + School/College Career Guidance Practitioner. |
| **FIRO-B Rule Interpretation** | Qualified/certified FIRO-B practitioner AND verified licensing/usage-rights sign-off across all 5 `releasePolicyService.ts` gates. |

## 2. Mandatory Governance Controls

1. **Conflict-of-Interest Declaration:** Every formal approval record must include `conflictOfInterestDeclared: true` and `conflictDisclosure` (`"None"` or explicit statement).
2. **Evidence & Source Requirements:** Regulated or degree-gated careers must include non-empty `sourceReferences` before promotion to `EXPERT_APPROVED`.
3. **Fail-Closed Technical Enforcement:**
   - `promoteCareerToExpertApproved()` rejects empty `reviewedBy`, missing `reviewerCredentials`, invalid `reviewedAt`, missing `conflictOfInterestDeclared`, or missing `reviewNotes`/`sourceReferences` for regulated professions.
   - `auditCareerGovernanceChange()` appends immutable audit entries (`fromStatus`, `toStatus`, `reviewedBy`, `reviewerCredentials`, `reviewedAt`, `rationale`) without overwriting past audit history.
   - `assertNoSilentApprovals()` verifies that `0` records in `CCA30_CAREER_METADATA` hold `EXPERT_APPROVED` without complete sign-off metadata.
4. **Re-Review Policy:** Any substantive change to question wording, scoring weights, qualification prerequisites, or FIRO-B rule predicates resets the affected record's status from `EXPERT_APPROVED` back to `PENDING_EXPERT_REVIEW` until re-signed.
