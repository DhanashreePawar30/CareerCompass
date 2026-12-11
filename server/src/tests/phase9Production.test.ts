import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import authRoutes from '../routes/authRoutes.js';
import cca30Routes from '../routes/cca30Routes.js';
import userRoutes from '../routes/userRoutes.js';
import assessmentRoutes from '../routes/assessmentRoutes.js';
import { signAuthToken, verifyAuthToken } from '../services/auth/authService.js';
import crypto from 'node:crypto';

test('Phase 9: DB-disconnected routes fail fast with HTTP 503 and degraded health status', async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/cca30', cca30Routes);
  app.use('/api/users', userRoutes);
  app.use('/api/assessment', assessmentRoutes);
  app.get('/api/health', (_req, res) => {
    const databaseConnected = mongoose.connection.readyState === 1;
    res.json({
      status: databaseConnected ? 'ok' : 'degraded',
      database: databaseConnected ? 'connected' : 'disconnected',
    });
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    const healthBody = (await health.json()) as { status: string; database: string };
    assert.equal(healthBody.status, 'degraded');
    assert.equal(healthBody.database, 'disconnected');

    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'down@example.com', password: 'Password123!' }),
    });
    assert.equal(reg.status, 503);

    const cca = await fetch(`${baseUrl}/api/cca30/attempts`, { method: 'POST' });
    assert.equal(cca.status, 503);

    const userProg = await fetch(`${baseUrl}/api/users/down@example.com/progress`);
    assert.equal(userProg.status, 503);

    const legacy = await fetch(`${baseUrl}/api/assessment/session`, { method: 'POST' });
    assert.equal(legacy.status, 503);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Phase 9: expired JWT tokens are rejected', () => {
  const prevSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'phase9_test_secret_with_at_least_32_characters';
  try {
    // Valid token verifies
    const valid = signAuthToken({ userId: 'u1', email: 'u1@example.com', role: 'student' });
    assert.ok(verifyAuthToken(valid));

    // Manually construct an expired HS256 JWT
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const past = Math.floor(Date.now() / 1000) - 3600;
    const payload = Buffer.from(
      JSON.stringify({ sub: 'u1', email: 'u1@example.com', role: 'student', iat: past - 60, exp: past })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', process.env.JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
    const expired = `${header}.${payload}.${sig}`;
    assert.equal(verifyAuthToken(expired), null);
  } finally {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});
