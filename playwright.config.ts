import { defineConfig, devices } from '@playwright/test';

const remoteBaseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  testIgnore: remoteBaseURL ? undefined : '**/qa-smoke.spec.ts',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: remoteBaseURL ?? 'http://127.0.0.1:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: remoteBaseURL ? 'block' : 'allow'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  ...(remoteBaseURL
    ? {}
    : {
        webServer: {
          command: 'npm --prefix ClientApplicationV3 run start -- --host 127.0.0.1 --port 4200',
          url: 'http://127.0.0.1:4200',
          reuseExistingServer: !process.env.CI,
          timeout: 120_000
        }
      })
});
