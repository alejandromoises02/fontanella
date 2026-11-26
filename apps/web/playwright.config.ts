import { defineConfig, devices } from '@playwright/test';

const API_PORT = 3100;
const WEB_PORT = 5174;
const EXTERNAL_BASE_URL = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: EXTERNAL_BASE_URL ?? `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
  webServer: EXTERNAL_BASE_URL
    ? []
    : [
        {
          command: 'bash e2e/start-api.sh',
          url: `http://127.0.0.1:${API_PORT}/api/v1/health`,
          reuseExistingServer: false,
          timeout: 120_000,
        },
        {
          command: `pnpm exec vite --port ${WEB_PORT} --strictPort`,
          url: `http://localhost:${WEB_PORT}`,
          env: { API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}` },
          reuseExistingServer: false,
          timeout: 60_000,
        },
      ],
});
