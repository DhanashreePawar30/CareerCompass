import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../routes/authRoutes.js';
import assessmentRoutes from '../routes/assessmentRoutes.js';
import { validateDatabaseConfigAtStartup } from '../config/db.js';
import { validateAuthConfigAtStartup, verifyAuthToken, signAuthToken } from '../services/auth/authService.js';

async function startTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/assessment', assessmentRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind test server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl };
}

test('Phase 7.1: legacy /api/assessment/* routes enforce JWT auth, ownership, anti-spoofing, 400 ObjectId, and 404 handling', async () => {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { server, baseUrl } = await startTestApp();

  try {
    // 1. Unauthenticated requests receive 401 (even with spoofed X-User-Email header)
    const unauthSession = await fetch(`${baseUrl}/api/assessment/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': 'spoofed@example.com',
      },
      body: JSON.stringify({ userId: '000000000000000000000001' }),
    });
    assert.equal(unauthSession.status, 401);

    const unauthResults = await fetch(`${baseUrl}/api/assessment/results/000000000000000000000001`);
    assert.equal(unauthResults.status, 401);

    // Register two synthetic students
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student_a_p71@example.com', password: 'Password123!' }),
    });
    assert.equal(regA.status, 201);
    const authA = (await regA.json()) as { token: string; user: { id: string; email: string } };

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student_b_p71@example.com', password: 'Password123!' }),
    });
    assert.equal(regB.status, 201);
    const authB = (await regB.json()) as { token: string; user: { id: string; email: string } };

    // 2. Spoofed request-body userId does NOT override JWT-derived ownership
    const createRes = await fetch(`${baseUrl}/api/assessment/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authA.token}`,
      },
      body: JSON.stringify({ userId: authB.user.id }),
    });
    assert.equal(createRes.status, 201);
    const createdSession = (await createRes.json()) as { _id: string; sessionToken: string; userId: string };
    assert.equal(createdSession.userId, authA.user.id);

    // 3. Authenticated owner can read session by token and save FIRO-B scores + read results
    const getOwned = await fetch(`${baseUrl}/api/assessment/session/${createdSession.sessionToken}`, {
      headers: { Authorization: `Bearer ${authA.token}` },
    });
    assert.equal(getOwned.status, 200);

    const saveScores = await fetch(`${baseUrl}/api/assessment/firo-b/scores`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authA.token}`,
      },
      body: JSON.stringify({
        sessionId: createdSession._id,
        eiScore: 50,
        wiScore: 50,
        ecScore: 50,
        wcScore: 50,
        eaScore: 50,
        waScore: 50,
      }),
    });
    assert.equal(saveScores.status, 201);

    const getResultsOwned = await fetch(`${baseUrl}/api/assessment/results/${createdSession._id}`, {
      headers: { Authorization: `Bearer ${authA.token}` },
    });
    assert.equal(getResultsOwned.status, 200);

    // 4. Cross-student access is blocked with 403
    const crossTokenAccess = await fetch(`${baseUrl}/api/assessment/session/${createdSession.sessionToken}`, {
      headers: { Authorization: `Bearer ${authB.token}` },
    });
    assert.equal(crossTokenAccess.status, 403);

    const crossResultsAccess = await fetch(`${baseUrl}/api/assessment/results/${createdSession._id}`, {
      headers: { Authorization: `Bearer ${authB.token}` },
    });
    assert.equal(crossResultsAccess.status, 403);

    const crossMutateScores = await fetch(`${baseUrl}/api/assessment/trait-scores`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authB.token}`,
      },
      body: JSON.stringify({
        sessionId: createdSession._id,
        analytical: 10,
        technical: 10,
        creative: 10,
        leadership: 10,
        people: 10,
      }),
    });
    assert.equal(crossMutateScores.status, 403);

    // 5. Invalid ObjectId returns 400
    const badId = await fetch(`${baseUrl}/api/assessment/results/not-an-objectid`, {
      headers: { Authorization: `Bearer ${authA.token}` },
    });
    assert.equal(badId.status, 400);

    // 6. Missing resource with valid ObjectId returns 404
    const missingId = new mongoose.Types.ObjectId().toString();
    const notFound = await fetch(`${baseUrl}/api/assessment/results/${missingId}`, {
      headers: { Authorization: `Bearer ${authA.token}` },
    });
    assert.equal(notFound.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
    await mongo.stop();
  }
});

test('Phase 7.1: production startup requires MONGODB_URI and strong JWT_SECRET', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevUri = process.env.MONGODB_URI;
  const prevSecret = process.env.JWT_SECRET;

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.MONGODB_URI;
    assert.throws(() => validateDatabaseConfigAtStartup(), /MONGODB_URI must be set/);

    process.env.MONGODB_URI = 'mongodb://localhost:27017/careercompass_test';
    assert.equal(validateDatabaseConfigAtStartup(), 'mongodb://localhost:27017/careercompass_test');

    process.env.JWT_SECRET = 'weak';
    assert.throws(() => validateAuthConfigAtStartup(), /JWT_SECRET must be set/);

    process.env.JWT_SECRET = 'a_very_strong_production_secret_with_at_least_32_characters';
    assert.doesNotThrow(() => validateAuthConfigAtStartup());

    const token = signAuthToken({
      userId: 'user-1',
      email: 'student@example.com',
      role: 'student',
    });
    const decoded = verifyAuthToken(token);
    assert.ok(decoded);
    assert.equal(decoded.email, 'student@example.com');
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = prevUri;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});
