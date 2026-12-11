import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, '../server');

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5178',
    headless: true,
    launchOptions: {
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx src/index.ts',
      cwd: SERVER_DIR,
      url: 'http://127.0.0.1:5055/api/health',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        PORT: '5055',
        MONGODB_URI: '',
      },
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5178 --strictPort',
      cwd: __dirname,
      url: 'http://127.0.0.1:5178',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_TARGET: 'http://127.0.0.1:5055',
      },
    },
  ],
});
