import './config/env.js';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDatabase, validateDatabaseConfigAtStartup } from './config/db.js';
import aiRoutes from './routes/aiRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import cca30Routes from './routes/cca30Routes.js';
import {
  isGeminiConfigured,
  getGeminiModel,
  validateGeminiConfigAtStartup,
} from './services/ai/geminiClient.js';
import { validateAuthConfigAtStartup } from './services/auth/authService.js';

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0) {
        return callback(null, process.env.NODE_ENV !== 'production');
      }
      return callback(null, allowedOrigins.includes(origin));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/assessment', assessmentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/cca30', cca30Routes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.json({
    status: databaseConnected ? 'ok' : 'degraded',
    service: 'CareerCompass AI + Database Backend',
    aiConfigured: isGeminiConfigured(),
    aiModel: getGeminiModel() || null,
    database: databaseConnected ? 'connected' : 'disconnected',
  });
});

const connectWithRetry = async (): Promise<void> => {
  try {
    await connectDatabase();
  } catch (error) {
    console.error('[Database] Unexpected connection failure:', error instanceof Error ? error.name : 'Unknown error');
  }
  if (mongoose.connection.readyState !== 1) {
    const retry = setTimeout(() => {
      void connectWithRetry();
    }, 10000);
    retry.unref();
  }
};

// Start the API immediately in dev; in production, require persistent DB connectivity before listening.
async function startServer() {
  try {
    validateAuthConfigAtStartup();
    validateDatabaseConfigAtStartup();
    validateGeminiConfigAtStartup();

    if (process.env.NODE_ENV === 'production') {
      await connectDatabase();
      if (mongoose.connection.readyState !== 1) {
        throw new Error('[Database] FATAL: Production server cannot start without an active MongoDB connection.');
      }
    } else {
      void connectWithRetry();
    }

    const server = app.listen(PORT, () => {
      console.log(`🧭 CareerCompass Backend running at http://localhost:${PORT}`);
      console.log(`   📡 AI routes:         /api/ai/*`);
      console.log(`   📊 Assessment routes:  /api/assessment/*`);
      console.log(`   👤 User routes:        /api/users/:email/progress`);
      console.log(`   🏥 Health check:       /api/health`);
      console.log(
        isGeminiConfigured()
          ? `   🤖 Gemini:             configured (model: ${getGeminiModel()})`
          : '   🤖 Gemini:             NOT configured — set GEMINI_API_KEY & GEMINI_MODEL in server/.env (using deterministic fallback)'
      );
    });

    const shutdown = async (signal: string) => {
      console.log(`[Server] Received ${signal}; shutting down gracefully...`);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
      }
      process.exit(0);
    };

    process.once('SIGINT', () => void shutdown('SIGINT'));
    process.once('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('[Server] Failed to start:', error);
    process.exit(1);
  }
}

startServer();
