import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * Load server/.env by absolute path when process environment variables are not
 * explicitly provided by the host runtime or test harness.
 *
 * Must be imported before any module that reads process.env.
 */
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(serverRoot, '.env') });
