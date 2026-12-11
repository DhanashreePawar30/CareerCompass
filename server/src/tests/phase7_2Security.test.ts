import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../routes/authRoutes.js';
import aiRoutes from '../routes/aiRoutes.js';

async function startTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/ai', aiRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind test server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl };
}

const VALID_AI_PAYLOAD = {
  firoBScores: { EI: 50, WI: 60, EC: 40, WC: 30, EA: 70, WA: 55 },
  profile: {
    educationLevel: 'Undergraduate',
    courseStream: 'Computer Science',
    institution: 'Test Institute',
    gradePercentage: '8.5',
    skills: ['TypeScript'],
  },
  archetype: { id: 'arch-1', name: 'Architect', title: 'Systems Architect' },
  careerResults: [{ id: 'tech-software-developer', title: 'Software Developer', matchPercentage: 85 }],
};

test('Phase 7.2: /api/ai/firob-synthesis enforces auth, schema validation, release guard, and rate limiting', async () => {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { server, baseUrl } = await startTestApp();

  try {
    // 1. Unauthenticated request (even with spoofed X-User-Email) -> 401
    const unauth = await fetch(`${baseUrl}/api/ai/firob-synthesis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': 'spoof@example.com',
      },
      body: JSON.stringify(VALID_AI_PAYLOAD),
    });
    assert.equal(unauth.status, 401);

    // Register synthetic student
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student_p72@example.com', password: 'Password123!' }),
    });
    assert.equal(reg.status, 201);
    const { token } = (await reg.json()) as { token: string };

    // 2. PARTICIPANT_RELEASE rejected with 403
    const blockedRelease = await fetch(`${baseUrl}/api/ai/firob-synthesis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...VALID_AI_PAYLOAD, releaseMode: 'PARTICIPANT_RELEASE' }),
    });
    assert.equal(blockedRelease.status, 403);

    // 3. Invalid payload -> 400
    const badPayload = await fetch(`${baseUrl}/api/ai/firob-synthesis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ firoBScores: { EI: 999 } }),
    });
    assert.equal(badPayload.status, 400);

    // 4. Valid authenticated request -> 200 (deterministic fallback when Gemini unconfigured)
    const okRes = await fetch(`${baseUrl}/api/ai/firob-synthesis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(VALID_AI_PAYLOAD),
    });
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as { source: string };
    assert.ok(body.source === 'gemini' || body.source === 'fallback');

    // 5. Rate limit enforcement -> 429 after 20 requests in window
    let hit429 = false;
    for (let i = 0; i < 22; i += 1) {
      const r = await fetch(`${baseUrl}/api/ai/firob-synthesis`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(VALID_AI_PAYLOAD),
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
    await mongo.stop();
  }
});
