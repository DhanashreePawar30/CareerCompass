import { z } from 'zod';
import {
  CareerMetadataEntry,
  CareerMetadataEntrySchema,
  MetadataReviewStatus,
} from '../../data/cca30/v2/careerMetadata.js';

export const ExpertSignOffSubmissionSchema = z.object({
  reviewedBy: z.string().trim().min(3, 'Reviewer name is required'),
  reviewerCredentials: z.string().trim().min(3, 'Reviewer credentials are required'),
  reviewedAt: z.string().refine(
    (v) => {
      if (!/^\d{4}-\d{2}-\d{2}/.test(v)) return false;
      const ms = Date.parse(v);
      return !Number.isNaN(ms) && ms <= Date.now() + 60_000;
    },
    { message: 'reviewedAt must be a valid non-future ISO date' }
  ),
  conflictOfInterestDeclared: z.literal(true),
  conflictDisclosure: z.string().trim().min(1, 'Conflict of interest disclosure is required'),
  evidenceBasis: z.string().trim().min(5, 'Evidence basis or verification note is required'),
  rationale: z.string().trim().min(10, 'Approval rationale is required'),
});

export type ExpertSignOffSubmission = z.infer<typeof ExpertSignOffSubmissionSchema>;

export interface GovernanceAuditEntry {
  careerId: string;
  fromStatus: MetadataReviewStatus;
  toStatus: MetadataReviewStatus;
  reviewedBy: string;
  reviewerCredentials: string;
  reviewedAt: string;
  conflictDisclosure: string;
  rationale: string;
  recordedAt: string;
}

/**
 * Promotes a career record copy to EXPERT_APPROVED only when all external reviewer
 * credentials, conflict-of-interest declarations, source references, and work values
 * are verified. Never alters the static catalogue without explicit caller action.
 */
export function promoteCareerToExpertApproved(
  career: CareerMetadataEntry,
  rawSignOff: ExpertSignOffSubmission | unknown,
  auditTrail: GovernanceAuditEntry[]
): CareerMetadataEntry {
  const parsedSignOff = ExpertSignOffSubmissionSchema.parse(rawSignOff);

  if (!career.sourceReferences || career.sourceReferences.length === 0) {
    throw new Error(
      `Cannot approve ${career.careerId}: at least one verified sourceReference is required.`
    );
  }
  if (!career.workValues || career.workValues.length === 0) {
    throw new Error(
      `Cannot approve ${career.careerId}: verified workValues must be populated before approval.`
    );
  }

  const updated = CareerMetadataEntrySchema.parse({
    ...career,
    metadataReviewStatus: 'EXPERT_APPROVED',
    reviewedBy: parsedSignOff.reviewedBy,
    reviewerCredentials: parsedSignOff.reviewerCredentials,
    reviewedAt: parsedSignOff.reviewedAt,
    reviewNotes: `${parsedSignOff.rationale} (Evidence: ${parsedSignOff.evidenceBasis})`,
  });

  auditTrail.push({
    careerId: career.careerId,
    fromStatus: career.metadataReviewStatus,
    toStatus: 'EXPERT_APPROVED',
    reviewedBy: parsedSignOff.reviewedBy,
    reviewerCredentials: parsedSignOff.reviewerCredentials,
    reviewedAt: parsedSignOff.reviewedAt,
    conflictDisclosure: parsedSignOff.conflictDisclosure,
    rationale: parsedSignOff.rationale,
    recordedAt: new Date().toISOString(),
  });

  return updated;
}

/**
 * Resets an approved career record back to PENDING_EXPERT_REVIEW after substantive
 * metadata edits and records an immutable audit-trail entry.
 */
export function requireReReviewOnChange(
  career: CareerMetadataEntry,
  changedBy: string,
  changeReason: string,
  auditTrail: GovernanceAuditEntry[]
): CareerMetadataEntry {
  if (!changedBy.trim() || !changeReason.trim()) {
    throw new Error('changedBy and changeReason are required for governance re-review');
  }

  const downgraded = CareerMetadataEntrySchema.parse({
    ...career,
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: `Re-review required: ${changeReason}`,
  });

  auditTrail.push({
    careerId: career.careerId,
    fromStatus: career.metadataReviewStatus,
    toStatus: 'PENDING_EXPERT_REVIEW',
    reviewedBy: changedBy.trim(),
    reviewerCredentials: 'Catalogue Maintainer (Re-review Trigger)',
    reviewedAt: new Date().toISOString(),
    conflictDisclosure: 'N/A',
    rationale: changeReason.trim(),
    recordedAt: new Date().toISOString(),
  });

  return downgraded;
}

/**
 * Verifies that zero records in a catalogue hold EXPERT_APPROVED without complete
 * external sign-off metadata.
 */
export function assertNoUnverifiedExpertApprovals(catalogue: CareerMetadataEntry[]): void {
  for (const entry of catalogue) {
    CareerMetadataEntrySchema.parse(entry);
    if (entry.metadataReviewStatus === 'EXPERT_APPROVED') {
      if (!entry.reviewedBy || !entry.reviewerCredentials || !entry.reviewedAt) {
        throw new Error(`Audit failure: ${entry.careerId} is EXPERT_APPROVED without reviewer metadata`);
      }
    }
  }
}
