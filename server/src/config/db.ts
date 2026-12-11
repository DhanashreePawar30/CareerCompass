import mongoose from 'mongoose';

mongoose.set('bufferCommands', false);
mongoose.connection.on('error', (err) => {
  console.error('[Database] MongoDB connection error:', err.name);
});
mongoose.connection.on('disconnected', () => {
  console.log('[Database] MongoDB disconnected');
});

/**
 * Validates database configuration at server startup.
 * Production requires an explicit persistent MONGODB_URI and never permits in-memory fallback.
 */
export function validateDatabaseConfigAtStartup(): string | undefined {
  const uri = process.env.MONGODB_URI?.trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && !uri) {
    throw new Error(
      '[Database] FATAL: MONGODB_URI must be set when NODE_ENV=production. In-memory MongoDB fallback is disabled in production.'
    );
  }

  return uri || undefined;
}

/**
 * Connect to MongoDB.
 * - In production, requires MONGODB_URI and throws if connection fails (never logs credentials).
 * - In development/test (when MONGODB_URI is unset), uses mongodb-memory-server.
 */
export async function connectDatabase(): Promise<void> {
  const uri = validateDatabaseConfigAtStartup();
  const isProd = process.env.NODE_ENV === 'production';

  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log(`[Database] Connected to MongoDB: ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    } catch (error) {
      const errName = error instanceof Error ? error.name : 'UnknownError';
      console.error(
        '[Database] Could not connect to MongoDB; database routes will remain unavailable.',
        errName
      );
      if (isProd) {
        throw new Error(`[Database] FATAL: Production MongoDB connection failed (${errName}).`);
      }
    }
  } else {
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const memoryServer = await MongoMemoryServer.create();
      const memoryUri = memoryServer.getUri();
      await mongoose.connect(memoryUri, { serverSelectionTimeoutMS: 5000 });
      console.log('[Database] Connected to in-memory MongoDB.');
      console.log('[Database] Data will be lost on server restart. Set MONGODB_URI in .env for persistence.');
    } catch (error) {
      console.error(
        '[Database] Could not start in-memory MongoDB; database routes will remain unavailable.',
        error instanceof Error ? error.name : 'Unknown error'
      );
    }
  }
}
