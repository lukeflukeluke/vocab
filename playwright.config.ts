import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Claude Code cloud sessions come with a Chromium at /opt/pw-browsers/chromium, whose
// build changes over time and need not match the one this version of @playwright/test
// would download. So the tests launch that browser directly when it is there, and fall
// back to Playwright's own browser (after `npx playwright install chromium`) elsewhere.
const PREINSTALLED = '/opt/pw-browsers/chromium';
const launchOptions = existsSync(PREINSTALLED) ? { executablePath: PREINSTALLED } : {};

const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    launchOptions,
  },
  projects: [
    // The main target. iPhone size and touch, rendered by Chromium (WebKit is not installed).
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
