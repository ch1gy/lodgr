import { defineConfig } from '@playwright/test';

// One backend, one browser, tests in order: the flows build on each other
// (a client is added, then a ticket is filed for it, and so on), so they run
// serially against a single server started by support/global-setup.ts.
export default defineConfig({
  testDir: './tests',
  outputDir: './results/artifacts',
  globalSetup: './support/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // The backend is a debug build: password hashing alone takes several seconds.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { outputFolder: 'results/report', open: 'never' }]],
  use: {
    viewport: { width: 1440, height: 900 },
    actionTimeout: 30_000,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
