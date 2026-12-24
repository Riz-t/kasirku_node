import { defineConfig } from '@playwright/test';

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/kasirku_node_test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5174',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node apps/api/dist/server.js',
      cwd: '..',
      url: 'http://127.0.0.1:4001/api/v1/health',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: '4001',
        CORS_ORIGIN: 'http://127.0.0.1:5174',
        DATABASE_URL: TEST_DB_URL,
        JWT_SECRET: 'kasirku-e2e-test-secret-min-32-characters',
      },
    },
    {
      command: 'pnpm --filter @kasirku/web exec vite preview --host 127.0.0.1 --port 5174 --strictPort',
      cwd: '..',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_PROXY_TARGET: 'http://127.0.0.1:4001',
      },
    },
  ],
});
