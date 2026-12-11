import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  CCA30_CAREER_METADATA,
  CareerMetadataEntrySchema,
  getEligibleRecommendationCareers,
  getExpertApprovedCareers,
  getPendingReviewCareers,
  getPrototypeActiveCareers,
  LEGACY_CAREER_ID_MAP,
  resolveCareerIds,
  validateCareerCatalogue,
  type CareerMetadataEntry,
} from '../data/cca30/v2/careerMetadata.js';
import { CustomAssessmentAttempt } from '../models/index.js';
import { generateCca30Recommendations } from '../services/cca30/cca30RecommendationService.js';
import { scoreRiasecInterests } from '../services/cca30/cca30InterestScoring.js';
import { scoreFieldClusters } from '../services/cca30/cca30FieldScoring.js';
import { scoreAptitude } from '../services/cca30/cca30AptitudeScoring.js';
import { scoreWorkPreferences } from '../services/cca30/cca30PreferenceScoring.js';
import { indexResponsesByQuestionId, type Cca30V2ResponseItem } from '../services/cca30/cca30ValidationService.js';

function buildResponses(
  riasec: 'R' | 'I' | 'A' | 'S' | 'E' | 'C',
  cluster: string,
  setting: string
): Cca30V2ResponseItem[] {
  const out: Cca30V2ResponseItem[] = [1, 2, 3, 4, 5, 6].map((n) => ({
    questionId: `Q${n}`,
    format: 'single_choice',
    selectedOptionId: `Q${n}_${riasec}`,
  }));
  for (let i = 7; i <= 12; i++) {
    const qId = `Q${i}`;
    out.push({
      questionId: qId,
      format: 'rating_grid_6',
      ratings: {
        [`${qId}_R`]: riasec === 'R' ? 'LIKE_A_LOT' : 'ITS_OKAY',
        [`${qId}_I`]: riasec === 'I' ? 'LIKE_A_LOT' : 'ITS_OKAY',
        [`${qId}_A`]: riasec === 'A' ? 'LIKE_A_LOT' : 'ITS_OKAY',
        [`${qId}_S`]: riasec === 'S' ? 'LIKE_A_LOT' : 'ITS_OKAY',
        [`${qId}_E`]: riasec === 'E' ? 'LIKE_A_LOT' : 'ITS_OKAY',
        [`${qId}_C`]: riasec === 'C' ? 'LIKE_A_LOT' : 'ITS_OKAY',
      },
    });
  }
  out.push(
    { questionId: 'Q13', format: 'select_two', selectedOptionIds: [`Q13_${cluster}`, 'Q13_TEC'] },
    { questionId: 'Q14', format: 'select_two', selectedOptionIds: [`Q14_${cluster}`, 'Q14_BUS'] },
    { questionId: 'Q15', format: 'single_choice', selectedOptionId: `Q15_${cluster}` },
    { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: [`Q16_${cluster}`] },
    { questionId: 'Q17', format: 'select_up_to_two_with_exclusive', selectedOptionIds: ['Q17_NONE_OPEN_TO_ALL'] },
    { questionId: 'Q18', format: 'aptitude_mcq', selectedOptionId: 'Q18_A' },
    { questionId: 'Q19', format: 'aptitude_mcq', selectedOptionId: 'Q19_C' },
    { questionId: 'Q20', format: 'aptitude_mcq', selectedOptionId: 'Q20_D' },
    { questionId: 'Q21', format: 'aptitude_mcq', selectedOptionId: 'Q21_B' },
    { questionId: 'Q22', format: 'aptitude_mcq', selectedOptionId: 'Q22_A' },
    { questionId: 'Q23', format: 'aptitude_mcq', selectedOptionId: 'Q23_C' },
    { questionId: 'Q24', format: 'aptitude_mcq', selectedOptionId: 'Q24_D' },
    { questionId: 'Q25', format: 'aptitude_mcq', selectedOptionId: 'Q25_B' },
    { questionId: 'Q26', format: 'aptitude_mcq', selectedOptionId: 'Q26_C' },
    { questionId: 'Q27', format: 'aptitude_mcq', selectedOptionId: 'Q27_B' },
    { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_CREATIVITY', 'Q28_IMPACT'] },
    { questionId: 'Q29', format: 'single_choice', selectedOptionId: setting },
    { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_ABOUT_5_TO_6_YEARS' }
  );
  return out;
}

test('Phase 4B.1 catalogue integrity: 21 PROTOTYPE_ACTIVE, 23 PENDING_EXPERT_REVIEW, 0 EXPERT_APPROVED', () => {
  const res = validateCareerCatalogue();
  assert.equal(res.valid, true, res.errors.join('; '));

  const proto = getPrototypeActiveCareers();
  const expert = getExpertApprovedCareers();
  const eligible = getEligibleRecommendationCareers();
  const pending = getPendingReviewCareers();

  assert.equal(proto.length, 21);
  assert.equal(expert.length, 0);
  assert.equal(eligible.length, 21);
  assert.equal(pending.length, 23);
  assert.equal(CCA30_CAREER_METADATA.length, 44);
});

test('Phase 4B.1 EXPERT_APPROVED requires reviewedBy, reviewerCredentials, and valid reviewedAt date', () => {
  const missingReviewer = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    metadataReviewStatus: 'EXPERT_APPROVED',
  });
  assert.equal(missingReviewer.success, false);

  const invalidDate = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    metadataReviewStatus: 'EXPERT_APPROVED',
    reviewedBy: 'Synthetic Reviewer',
    reviewerCredentials: 'M.A. Career Counselling',
    reviewedAt: 'not-a-date',
  });
  assert.equal(invalidDate.success, false);

  const validExpert = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    metadataReviewStatus: 'EXPERT_APPROVED',
    reviewedBy: 'Synthetic Reviewer',
    reviewerCredentials: 'M.A. Career Counselling',
    reviewedAt: '2026-12-11',
  });
  assert.equal(validExpert.success, true);
});

test('Phase 4B.1 EXPERT_APPROVED records are eligible alongside PROTOTYPE_ACTIVE in recommendations', () => {
  const map = indexResponsesByQuestionId(buildResponses('I', 'TEC', 'Q29_DESK_BASED'));
  const expertCandidate: CareerMetadataEntry = {
    ...CCA30_CAREER_METADATA[0],
    careerId: 'synthetic-expert-reviewed-dev',
    careerName: 'Synthetic Expert-Reviewed Developer',
    metadataReviewStatus: 'EXPERT_APPROVED',
    reviewedBy: 'Synthetic Reviewer',
    reviewerCredentials: 'PhD Occupational Psychology',
    reviewedAt: '2026-12-11',
  };

  const recs = generateCca30Recommendations({
    riasec: scoreRiasecInterests(map),
    fieldClusters: scoreFieldClusters(map),
    aptitude: scoreAptitude(map),
    workPreferences: scoreWorkPreferences(map),
    careerCatalog: [...CCA30_CAREER_METADATA, expertCandidate],
    limit: 30,
  });

  const foundExpert = recs.find((r) => r.careerId === 'synthetic-expert-reviewed-dev');
  assert.ok(foundExpert);
  assert.equal(foundExpert.metadataReviewStatus, 'EXPERT_APPROVED');
});

test('Catalogue validation rejects duplicate IDs, invalid cluster/workSetting/workValue/horizon, and missing review status', () => {
  const dup = validateCareerCatalogue([...CCA30_CAREER_METADATA, CCA30_CAREER_METADATA[0]]);
  assert.equal(dup.valid, false);
  assert.ok(dup.errors.some((e) => e.includes('Duplicate careerId')));

  const badCluster = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    primaryCluster: 'INVALID',
  });
  assert.equal(badCluster.success, false);

  const badSetting = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    workSettings: ['OUTER_SPACE'],
  });
  assert.equal(badSetting.success, false);

  const badValue = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    workValues: ['NOT_A_VALUE'],
  });
  assert.equal(badValue.success, false);

  const badHorizon = CareerMetadataEntrySchema.safeParse({
    ...CCA30_CAREER_METADATA[0],
    trainingHorizon: 'FOREVER',
  });
  assert.equal(badHorizon.success, false);

  const missingReviewStatus = { ...CCA30_CAREER_METADATA[0] } as Record<string, unknown>;
  delete missingReviewStatus.metadataReviewStatus;
  assert.equal(CareerMetadataEntrySchema.safeParse(missingReviewStatus).success, false);
});

test('Legacy bundled career IDs map cleanly to split replacement IDs', () => {
  assert.equal(Object.keys(LEGACY_CAREER_ID_MAP).length, 6);
  const allEligibleIds = new Set(getEligibleRecommendationCareers().map((c) => c.careerId));
  for (const [legacyId, replacements] of Object.entries(LEGACY_CAREER_ID_MAP)) {
    const resolved = resolveCareerIds(legacyId);
    assert.deepEqual(resolved, replacements);
    for (const repId of replacements) {
      assert.equal(allEligibleIds.has(repId), true, `Missing replacement career ${repId} for ${legacyId}`);
    }
  }
});

test('Pending review candidates are excluded from normal student recommendations', () => {
  const map = indexResponsesByQuestionId(buildResponses('R', 'ENG', 'Q29_HANDS_ON_WORKPLACE'));
  const recs = generateCca30Recommendations({
    riasec: scoreRiasecInterests(map),
    fieldClusters: scoreFieldClusters(map),
    aptitude: scoreAptitude(map),
    workPreferences: scoreWorkPreferences(map),
    limit: 50,
  });

  const pendingIds = new Set(getPendingReviewCareers().map((c) => c.careerId));
  for (const rec of recs) {
    assert.equal(pendingIds.has(rec.careerId), false, `Pending career ${rec.careerId} leaked into student recommendations`);
  }
  assert.equal(recs.length, 21);
});

test('Multiple workSettings and multiple secondaryClusters work without duplicate career results', () => {
  // Architect has workSettings: ['DESK_BASED', 'HANDS_ON_WORKPLACE']
  const mapDesk = indexResponsesByQuestionId(buildResponses('A', 'CRE', 'Q29_DESK_BASED'));
  const recsDesk = generateCca30Recommendations({
    riasec: scoreRiasecInterests(mapDesk),
    fieldClusters: scoreFieldClusters(mapDesk),
    aptitude: scoreAptitude(mapDesk),
    workPreferences: scoreWorkPreferences(mapDesk),
    limit: 21,
  });
  const archDesk = recsDesk.find((r) => r.careerId === 'architect');
  assert.ok(archDesk);
  assert.equal(archDesk.components.workSettingMatch, 'Aligned');

  // Event Manager has secondaryClusters: ['BUS', 'CRE']; must appear at most once
  const eventMatches = recsDesk.filter((r) => r.careerId === 'event-manager');
  assert.equal(eventMatches.length, 1);
  assert.deepEqual(eventMatches[0].secondaryClusters, ['BUS', 'CRE']);
});

test('Historical saved CCA30 attempt results remain readable and unmodified in MongoDB', async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  try {
    const historical = await CustomAssessmentAttempt.create({
      studentRef: 'historical@example.com',
      assessmentVersion: 'CCA30_V2',
      questionBankVersion: 'CCA30_V2',
      scoringAlgorithmVersion: 'cca30-v2.0.0',
      status: 'scored',
      results: {
        recommendations: [
          {
            careerId: 'hospitality-sports-manager',
            careerName: 'Hospitality, Events & Sports Manager',
            primaryCluster: 'HOS',
            primaryClusterName: 'Hospitality, tourism, sports and events',
            secondaryCluster: 'BUS',
            secondaryClusterName: 'Business, finance and management',
            confidenceLabel: 'Moderate',
          },
        ],
      },
    });

    const loaded = await CustomAssessmentAttempt.findById(historical._id).lean();
    assert.ok(loaded);
    const savedRecs = (loaded.results as { recommendations: Array<{ careerId: string }> }).recommendations;
    assert.equal(savedRecs[0].careerId, 'hospitality-sports-manager');
    assert.deepEqual(resolveCareerIds(savedRecs[0].careerId), [
      'hospitality-manager',
      'event-manager',
      'sports-manager',
    ]);
  } finally {
    await mongoose.disconnect();
    await mongod.stop();
  }
});

// Type-check guard ensuring CareerMetadataEntry supports optional reviewNotes & sourceReferences
const _typeCheck: CareerMetadataEntry = {
  ...CCA30_CAREER_METADATA[0],
  reviewNotes: 'Checked',
  sourceReferences: [{ title: 'Ref', scope: 'Scope', verificationStatus: 'VERIFIED' }],
};
assert.ok(_typeCheck.careerId);
