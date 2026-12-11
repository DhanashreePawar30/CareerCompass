import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CCA30_CAREER_METADATA,
  getExpertApprovedCareers,
  getPendingReviewCareers,
  getPrototypeActiveCareers,
} from '../data/cca30/v2/careerMetadata.js';
import {
  assertNoUnverifiedExpertApprovals,
  GovernanceAuditEntry,
  promoteCareerToExpertApproved,
  requireReReviewOnChange,
} from '../services/governance/expertReviewGovernanceService.js';
import { validateCca30Responses, type Cca30V2ResponseItem } from '../services/cca30/cca30ValidationService.js';
import { scoreCca30Attempt } from '../services/cca30/cca30ScoringService.js';
import { validateFiroBRuleDataset } from '../services/firob/firobRuleLoader.js';
import { generateFiroBSyntheticReport } from '../services/firob/firobReportPipelineService.js';

function buildBaseResponses(
  ratingVal: 'LIKE_A_LOT' | 'ITS_OKAY' | 'NOT_FOR_ME' | 'HAVENT_TRIED',
  overrides: Partial<Record<string, Cca30V2ResponseItem>> = {}
): Cca30V2ResponseItem[] {
  const map: Record<string, Cca30V2ResponseItem> = {
    Q1: { questionId: 'Q1', format: 'single_choice', selectedOptionId: 'Q1_I' },
    Q2: { questionId: 'Q2', format: 'single_choice', selectedOptionId: 'Q2_I' },
    Q3: { questionId: 'Q3', format: 'single_choice', selectedOptionId: 'Q3_I' },
    Q4: { questionId: 'Q4', format: 'single_choice', selectedOptionId: 'Q4_I' },
    Q5: { questionId: 'Q5', format: 'single_choice', selectedOptionId: 'Q5_I' },
    Q6: { questionId: 'Q6', format: 'single_choice', selectedOptionId: 'Q6_I' },
    ...Object.fromEntries(
      (['Q7', 'Q8', 'Q9', 'Q10', 'Q11', 'Q12'] as const).map((q) => [
        q,
        {
          questionId: q,
          format: 'rating_grid_6',
          ratings: {
            [`${q}_R`]: ratingVal,
            [`${q}_I`]: ratingVal,
            [`${q}_A`]: ratingVal,
            [`${q}_S`]: ratingVal,
            [`${q}_E`]: ratingVal,
            [`${q}_C`]: ratingVal,
          },
        } as Cca30V2ResponseItem,
      ])
    ),
    Q13: { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_SCI'] },
    Q14: { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_ENG'] },
    Q15: { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_TEC' },
    Q16: { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC'] },
    Q17: { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN'] },
    Q18: { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_B' },
    Q19: { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_C' },
    Q20: { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_C' },
    Q21: { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_B' },
    Q22: { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_C' },
    Q23: { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_C' },
    Q24: { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_B' },
    Q25: { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_B' },
    Q26: { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_B' },
    Q27: { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_C' },
    Q28: { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_CREATIVITY_PROBLEM_SOLVING', 'Q28_INDEPENDENCE_AUTONOMY'] },
    Q29: { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_DESK_DIGITAL' },
    Q30: { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_3_4_YRS' },
  };
  for (const [k, v] of Object.entries(overrides)) {
    if (v) map[k] = v;
  }
  return Object.values(map);
}

test('Phase 8 Governance: rejects fake/incomplete approvals, missing sources/values, and tracks immutable audit trail', () => {
  assertNoUnverifiedExpertApprovals(CCA30_CAREER_METADATA);
  assert.equal(getExpertApprovedCareers().length, 0);
  assert.equal(getPrototypeActiveCareers().length, 21);
  assert.equal(getPendingReviewCareers().length, 23);

  const auditTrail: GovernanceAuditEntry[] = [];
  const docRecord = CCA30_CAREER_METADATA.find((c) => c.careerId === 'physician-doctor')!;
  const hospRecord = CCA30_CAREER_METADATA.find((c) => c.careerId === 'hospitality-manager')!;
  const softDevRecord = CCA30_CAREER_METADATA.find((c) => c.careerId === 'software-developer')!;

  // Missing conflict-of-interest or empty credentials rejected
  assert.throws(() =>
    promoteCareerToExpertApproved(
      docRecord,
      {
        reviewedBy: 'A',
        reviewerCredentials: 'MD',
        reviewedAt: '2026-12-01',
        conflictOfInterestDeclared: true,
        conflictDisclosure: 'None',
        evidenceBasis: 'NMC guidelines',
        rationale: 'Insufficient name length',
      },
      auditTrail
    )
  );

  // Career missing sourceReferences rejected
  assert.throws(
    () =>
      promoteCareerToExpertApproved(
        softDevRecord,
        {
          reviewedBy: 'Dr. Ananya Rao',
          reviewerCredentials: 'Certified Career Counsellor (NCDA)',
          reviewedAt: '2026-12-01',
          conflictOfInterestDeclared: true,
          conflictDisclosure: 'None',
          evidenceBasis: 'Reviewed curriculum',
          rationale: 'Reviewed prerequisites and RIASEC profile',
        },
        auditTrail
      ),
    /sourceReference/i
  );

  // Career missing workValues rejected
  assert.throws(
    () =>
      promoteCareerToExpertApproved(
        { ...hospRecord, sourceReferences: docRecord.sourceReferences },
        {
          reviewedBy: 'Dr. Ananya Rao',
          reviewerCredentials: 'Certified Career Counsellor (NCDA)',
          reviewedAt: '2026-12-01',
          conflictOfInterestDeclared: true,
          conflictDisclosure: 'None',
          evidenceBasis: 'Reviewed NCHMCT syllabus',
          rationale: 'Work values still missing',
        },
        auditTrail
      ),
    /workValues/i
  );

  // Valid in-memory promotion + re-review reset appends audit log entries cleanly
  const promoted = promoteCareerToExpertApproved(
    docRecord,
    {
      reviewedBy: 'Dr. Ananya Rao',
      reviewerCredentials: 'MD, Certified Career Counsellor',
      reviewedAt: '2026-12-01',
      conflictOfInterestDeclared: true,
      conflictDisclosure: 'None',
      evidenceBasis: 'NMC Graduate Medical Education Regulations',
      rationale: 'Verified NEET-UG, MBBS duration, and investigative/social alignment.',
    },
    auditTrail
  );
  assert.equal(promoted.metadataReviewStatus, 'EXPERT_APPROVED');
  assert.equal(auditTrail.length, 1);

  const downgraded = requireReReviewOnChange(
    promoted,
    'Curriculum Maintainer',
    'Updated NMC internship note',
    auditTrail
  );
  assert.equal(downgraded.metadataReviewStatus, 'PENDING_EXPERT_REVIEW');
  assert.equal(auditTrail.length, 2);
});

test('Phase 8 Synthetic Validation: incomplete attempts, contradictory/insufficient evidence, prerequisite notes, and pending exclusion', () => {
  // Missing / incomplete assessment detected
  const incompleteCheck = validateCca30Responses(buildBaseResponses('ITS_OKAY').slice(0, 10), {
    requireAllQuestions: true,
  });
  assert.equal(incompleteCheck.valid, false);

  // All HAVENT_TRIED -> insufficient exposure, caps confidence below High
  const lowExpResult = scoreCca30Attempt({ responses: buildBaseResponses('HAVENT_TRIED') });
  assert.equal(lowExpResult.riasec.dataQualityFlags.moreThanHalfHaventTried, true);
  assert.ok(lowExpResult.recommendations.every((r) => r.confidenceLabel !== 'High'));

  // Contradictory evidence (TEC liked in Q13..Q15 + disliked in Q17)
  const conflictResult = scoreCca30Attempt({
    responses: buildBaseResponses('ITS_OKAY', {
      Q17: { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_TEC'] },
    }),
  });
  assert.equal(conflictResult.fieldClusters.clusters.TEC.explicitDislike, true);
  const softDevRec = conflictResult.recommendations.find((r) => r.careerId === 'software-developer');
  if (softDevRec) {
    assert.notEqual(softDevRec.confidenceLabel, 'High');
  }

  // Pending-review careers are never returned to students
  const pendingIds = new Set(getPendingReviewCareers().map((c) => c.careerId));
  assert.ok(conflictResult.recommendations.every((r) => !pendingIds.has(r.careerId)));

  // Academic prerequisites appear advisory when student lacks mandatory subjects
  const humanitiesStudent = scoreCca30Attempt({
    responses: buildBaseResponses('ITS_OKAY', {
      Q1: { questionId: 'Q1', format: 'single_choice', selectedOptionId: 'Q1_S' },
      Q2: { questionId: 'Q2', format: 'single_choice', selectedOptionId: 'Q2_S' },
      Q13: { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_HLT', 'Q13_SCI'] },
      Q14: { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_HLT', 'Q14_SCI'] },
      Q15: { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_HLT' },
      Q16: { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_HLT'] },
    }),
    profileIntake: {
      educationStage: 'CLASS_11_12',
      streamOrMainSubjects: 'Humanities',
      bestSubjects: ['History', 'Economics'],
    },
  });
  const docRec = humanitiesStudent.recommendations.find(
    (r) => r.careerId === 'physician-doctor' || r.careerId === 'physiotherapist'
  );
  assert.ok(docRec);
  assert.ok(docRec.academicPrerequisites.length > 0);
  assert.ok(docRec.eligibilityNote.length > 0);
});

test('Phase 8 FIRO-B Verification: 228-rule integrity, synthetic report traceability, and release block', async () => {
  const ruleCheck = validateFiroBRuleDataset();
  assert.equal(ruleCheck.valid, true);
  assert.equal(ruleCheck.totalRules, 228);

  const synthetic = await generateFiroBSyntheticReport({
    participantRef: 'phase8-synthetic-trace',
    scores: { eI: 0, wI: 9, eC: 9, wC: 0, eA: 5, wA: 5 },
    releaseMode: 'SYNTHETIC_PROTOTYPE',
  });
  assert.equal(synthetic.report.rulebookVersion, '2.1.0');
  assert.equal(synthetic.report.releasePolicyStatus, 'SYNTHETIC_PROTOTYPE_ONLY');
  assert.deepEqual(synthetic.report.traceability.scores, { eI: 0, wI: 9, eC: 9, wC: 0, eA: 5, wA: 5 });

  await assert.rejects(
    () =>
      generateFiroBSyntheticReport({
        participantRef: 'phase8-blocked-release',
        scores: { eI: 5, wI: 5, eC: 5, wC: 5, eA: 5, wA: 5 },
        releaseMode: 'PARTICIPANT_RELEASE',
      }),
    /blocked/i
  );
});
