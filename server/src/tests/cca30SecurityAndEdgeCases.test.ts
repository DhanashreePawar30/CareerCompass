import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../routes/authRoutes.js';
import userRoutes from '../routes/userRoutes.js';
import cca30Routes from '../routes/cca30Routes.js';
import { signAuthToken, validateAuthConfigAtStartup, verifyAuthToken } from '../services/auth/authService.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { generateCca30Recommendations } from '../services/cca30/cca30RecommendationService.js';
import { scoreRiasecInterests } from '../services/cca30/cca30InterestScoring.js';
import { scoreFieldClusters } from '../services/cca30/cca30FieldScoring.js';
import { scoreAptitude } from '../services/cca30/cca30AptitudeScoring.js';
import { scoreWorkPreferences } from '../services/cca30/cca30PreferenceScoring.js';
import { indexResponsesByQuestionId, type Cca30V2ResponseItem } from '../services/cca30/cca30ValidationService.js';

function buildCompleteResponses(): Cca30V2ResponseItem[] {
  const out: Cca30V2ResponseItem[] = [
    { questionId: 'Q1', format: 'single_choice', selectedOptionId: 'Q1_I' },
    { questionId: 'Q2', format: 'single_choice', selectedOptionId: 'Q2_I' },
    { questionId: 'Q3', format: 'single_choice', selectedOptionId: 'Q3_R' },
    { questionId: 'Q4', format: 'single_choice', selectedOptionId: 'Q4_I' },
    { questionId: 'Q5', format: 'single_choice', selectedOptionId: 'Q5_I' },
    { questionId: 'Q6', format: 'single_choice', selectedOptionId: 'Q6_R' },
  ];
  for (let i = 7; i <= 12; i++) {
    const qId = `Q${i}`;
    out.push({
      questionId: qId,
      format: 'rating_grid_6',
      ratings: {
        [`${qId}_R`]: 'LIKE_A_LOT',
        [`${qId}_I`]: 'LIKE_A_LOT',
        [`${qId}_A`]: 'ITS_OKAY',
        [`${qId}_S`]: 'NOT_FOR_ME',
        [`${qId}_E`]: 'NOT_FOR_ME',
        [`${qId}_C`]: 'ITS_OKAY',
      },
    });
  }
  out.push(
    { questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC', 'Q13_ENG'] },
    { questionId: 'Q14', format: 'select_two', selectedOptionIds: ['Q14_TEC', 'Q14_ENG'] },
    { questionId: 'Q15', format: 'single_choice', selectedOptionId: 'Q15_ENG' },
    { questionId: 'Q16', format: 'select_all_with_exclusive', selectedOptionIds: ['Q16_TEC', 'Q16_ENG'] },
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
    { questionId: 'Q28', format: 'select_two', selectedOptionIds: ['Q28_LEARNING_CHALLENGE', 'Q28_SECURITY'] },
    { questionId: 'Q29', format: 'single_choice', selectedOptionId: 'Q29_HANDS_ON_WORKPLACE' },
    { questionId: 'Q30', format: 'single_choice', selectedOptionId: 'Q30_ABOUT_3_TO_4_YEARS' }
  );
  return out;
}

test('Recommendation confidence never awards High without independent Field + RIASEC agreement', () => {
  const responses = buildCompleteResponses();
  const map = indexResponsesByQuestionId(responses);
  const recs = generateCca30Recommendations({
    riasec: scoreRiasecInterests(map),
    fieldClusters: scoreFieldClusters(map),
    aptitude: scoreAptitude(map),
    workPreferences: scoreWorkPreferences(map),
    profileIntake: {
      educationStage: 'CLASS_11_12',
      streamOrMainSubjects: 'Science (PCM)',
      bestSubjects: ['Mathematics', 'Physics'],
    },
    limit: 20,
  });

  for (const r of recs) {
    if (r.confidenceLabel === 'High') {
      assert.ok(
        r.components.fieldMatch === 'Confirmed interest' || r.components.fieldMatch === 'Worth exploring',
        `Career ${r.careerId} received High confidence without positive fieldMatch (${r.components.fieldMatch})`
      );
      assert.ok(
        r.components.riasecMatch === 'Strong' || r.components.riasecMatch === 'Partial',
        `Career ${r.careerId} received High confidence without positive riasecMatch`
      );
    }
  }
});

test('createRateLimiter returns HTTP 429 when limit is exceeded', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2, keyPrefix: 'test_rl' });
  let statusCode = 200;
  let nextCount = 0;

  const makeRes = () => ({
    setHeader() {},
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  });

  const req = { ip: '127.0.0.1' } as express.Request;
  limiter(req, makeRes() as unknown as express.Response, () => { nextCount++; });
  limiter(req, makeRes() as unknown as express.Response, () => { nextCount++; });
  limiter(req, makeRes() as unknown as express.Response, () => { nextCount++; });

  assert.equal(nextCount, 2);
  assert.equal(statusCode, 429);
});

test('CCA30 API enforces JWT auth, ownership, ObjectId validation, partial select_two, and immutability', async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/cca30', cca30Routes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Unauthenticated requests -> 401 (even if X-User-Email header is spoofed)
    const unauthStart = await fetch(`${baseUrl}/api/cca30/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Email': 'victim@example.com' },
      body: JSON.stringify({}),
    });
    assert.equal(unauthStart.status, 401);

    const unauthLatest = await fetch(`${baseUrl}/api/cca30/attempts/latest`);
    assert.equal(unauthLatest.status, 401);

    // 2. Register two distinct students
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'studentA@example.com', password: 'password123' }),
    });
    assert.equal(regA.status, 201);
    const tokenA = ((await regA.json()) as { token: string }).token;

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'studentB@example.com', password: 'password123' }),
    });
    assert.equal(regB.status, 201);
    const tokenB = ((await regB.json()) as { token: string }).token;

    // 3. Invalid ObjectId -> 400; valid non-existent ObjectId -> 404
    const badIdRes = await fetch(`${baseUrl}/api/cca30/attempts/not-a-valid-object-id`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(badIdRes.status, 400);

    const missingIdRes = await fetch(`${baseUrl}/api/cca30/attempts/507f1f77bcf86cd799439011`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(missingIdRes.status, 404);

    // 4. Student A starts an attempt & saves partial 1-of-2 select_two + resumes
    const startRes = await fetch(`${baseUrl}/api/cca30/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({}),
    });
    assert.equal(startRes.status, 201);
    const attemptId = ((await startRes.json()) as { attempt: { _id: string } }).attempt._id;

    const partialSave = await fetch(`${baseUrl}/api/cca30/attempts/${attemptId}/responses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        responses: [{ questionId: 'Q13', format: 'select_two', selectedOptionIds: ['Q13_TEC'] }],
      }),
    });
    assert.equal(partialSave.status, 200);

    // Resuming returns the saved partial Q13
    const resumeRes = await fetch(`${baseUrl}/api/cca30/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({}),
    });
    assert.equal(resumeRes.status, 200);
    const resumeBody = (await resumeRes.json()) as { resumed: boolean; attempt: { rawResponses: Record<string, { selectedOptionIds?: string[] }> } };
    assert.equal(resumeBody.resumed, true);
    assert.deepEqual(resumeBody.attempt.rawResponses.Q13.selectedOptionIds, ['Q13_TEC']);

    // 5. Cross-student access by Student B -> 403
    const crossGet = await fetch(`${baseUrl}/api/cca30/attempts/${attemptId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossGet.status, 403);

    const crossPut = await fetch(`${baseUrl}/api/cca30/attempts/${attemptId}/responses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ responses: [] }),
    });
    assert.equal(crossPut.status, 403);

    // 6. Student A submits complete attempt -> 200; subsequent edit/resubmit -> 409
    const submitRes = await fetch(`${baseUrl}/api/cca30/attempts/${attemptId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        profileIntake: {
          educationStage: 'CLASS_11_12',
          streamOrMainSubjects: 'Science (PCM)',
          bestSubjects: ['Mathematics', 'Physics'],
        },
        responses: buildCompleteResponses(),
      }),
    });
    assert.equal(submitRes.status, 200);

    const editAfterSubmit = await fetch(`${baseUrl}/api/cca30/attempts/${attemptId}/responses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ responses: [] }),
    });
    assert.equal(editAfterSubmit.status, 409);

    const resubmit = await fetch(`${baseUrl}/api/cca30/attempts/${attemptId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        profileIntake: {
          educationStage: 'CLASS_11_12',
          streamOrMainSubjects: 'Science (PCM)',
          bestSubjects: ['Mathematics', 'Physics'],
        },
        responses: buildCompleteResponses(),
      }),
    });
    assert.equal(resubmit.status, 409);

    // 7. /api/users/:email/progress enforces auth (401), owner access (200), and cross-student denial (403)
    const progUnauth = await fetch(`${baseUrl}/api/users/studenta@example.com/progress`);
    assert.equal(progUnauth.status, 401);

    const progSaveA = await fetch(`${baseUrl}/api/users/studenta@example.com/progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ personal: { name: 'Student A' } }),
    });
    assert.equal(progSaveA.status, 200);

    const progReadA = await fetch(`${baseUrl}/api/users/studenta@example.com/progress`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(progReadA.status, 200);

    const progCrossB = await fetch(`${baseUrl}/api/users/studenta@example.com/progress`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(progCrossB.status, 403);

    // 8. GET /api/cca30/attempts enforces auth (401), lists owner's attempts (scored + in-progress), and isolates Student B
    const attemptsUnauth = await fetch(`${baseUrl}/api/cca30/attempts`);
    assert.equal(attemptsUnauth.status, 401);

    const secondAttemptRes = await fetch(`${baseUrl}/api/cca30/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ forceNew: true }),
    });
    assert.equal(secondAttemptRes.status, 201);

    const attemptsListA = await fetch(`${baseUrl}/api/cca30/attempts`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(attemptsListA.status, 200);
    const listAData = (await attemptsListA.json()) as {
      attempts: Array<{ _id: string; status: string; topThreeCode?: string; topRecommendations?: Array<{ careerId: string }> }>;
    };
    assert.equal(listAData.attempts.length, 2);
    assert.equal(listAData.attempts[0].status, 'in_progress');
    assert.equal(listAData.attempts[1]._id, attemptId);
    assert.equal(listAData.attempts[1].status, 'scored');
    assert.ok(typeof listAData.attempts[1].topThreeCode === 'string' && listAData.attempts[1].topThreeCode.length === 3);
    assert.ok(Array.isArray(listAData.attempts[1].topRecommendations) && listAData.attempts[1].topRecommendations.length > 0);

    const attemptsListB = await fetch(`${baseUrl}/api/cca30/attempts`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(attemptsListB.status, 200);
    const listBData = (await attemptsListB.json()) as { attempts: unknown[] };
    assert.equal(listBData.attempts.length, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  }
});

test('JWT verification rejects non-HS256 algorithms and production startup fails without strong JWT_SECRET', () => {
  const validToken = signAuthToken({ userId: 'u1', email: 'u1@example.com', role: 'student' });
  const [, payload, sig] = validToken.split('.');
  const noneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const rs256Header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  assert.equal(verifyAuthToken(`${noneHeader}.${payload}.${sig}`), null);
  assert.equal(verifyAuthToken(`${rs256Header}.${payload}.${sig}`), null);

  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    assert.throws(() => validateAuthConfigAtStartup(), /FATAL: JWT_SECRET/);

    process.env.JWT_SECRET = 'short-secret';
    assert.throws(() => validateAuthConfigAtStartup(), /FATAL: JWT_SECRET/);

    process.env.JWT_SECRET = 'a-very-strong-production-secret-at-least-32-chars';
    assert.doesNotThrow(() => validateAuthConfigAtStartup());
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});
