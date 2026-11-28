import { defineConfig } from '@playwright/test';

const CHROMIUM_HEADLESS_SHELL =
  '/home/mate/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const CHROMIUM_FULL =
  '/home/mate/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const executablePath =
  process.env.PW_CHROMIUM_PATH ??
  (process.env.HEADED === '1' ? CHROMIUM_FULL : CHROMIUM_HEADLESS_SHELL);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    launchOptions: {
      executablePath,
    },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        viewport: { width: 412, height: 915 },
      },
    },
  ],
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
