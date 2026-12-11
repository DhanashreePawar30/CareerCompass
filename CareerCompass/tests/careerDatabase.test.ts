import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAREER_CLUSTERS,
  CAREER_DATABASE,
  validateCareerDatabase,
  type ClusterId,
} from '../src/data/careerDatabase.ts';

test('validateCareerDatabase passes on production career dataset and covers all 5 clusters', () => {
  const result = validateCareerDatabase();
  assert.equal(result.valid, true, result.errors.join('; '));
  assert.equal(CAREER_CLUSTERS.length, 5);
  assert.equal(CAREER_DATABASE.length, 5);
});

test('validateCareerDatabase detects duplicate cluster IDs', () => {
  const dupClusters = [...CAREER_CLUSTERS, CAREER_CLUSTERS[0]];
  const result = validateCareerDatabase(dupClusters, CAREER_DATABASE);
  assert.equal(result.valid, false);
  assert.match(result.errors[0], /Duplicate cluster id/);
});

test('validateCareerDatabase detects invalid career clusterId references', () => {
  const badCareers = [
    ...CAREER_DATABASE.slice(0, 4),
    { ...CAREER_DATABASE[4], clusterId: 'non-existent-cluster' as ClusterId },
  ];
  const result = validateCareerDatabase(CAREER_CLUSTERS, badCareers);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('unknown clusterId')));
});

test('validateCareerDatabase detects clusters with no assigned careers', () => {
  const missingAssignment = CAREER_DATABASE.filter((c) => c.clusterId !== 'ai-ml');
  const result = validateCareerDatabase(CAREER_CLUSTERS, missingAssignment);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('Cluster "ai-ml" has no assigned careers')));
});
