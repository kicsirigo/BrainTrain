import { expect, test } from '@playwright/test';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;
const FORBIDDEN_AUTH_PAYWALL_REGEX =
  /\b(premium|passkey|oauth|billing|subscription|login|password|register|sign\s*in)\b/i;
const RAW_DOTTED_KEY_REGEX =
  /\b(common|profile|training|extras|evaluation|nav|languages|onboarding|workout|errors)\.[a-zA-Z0-9_.]+\b/;

async function assertCleanScreen(page: import('@playwright/test').Page) {
  const bodyText = await page.locator('body').innerText();
  expect(bodyText).not.toMatch(MOJIBAKE_REGEX);
  expect(bodyText).not.toMatch(FORBIDDEN_AUTH_PAYWALL_REGEX);
  expect(bodyText).not.toMatch(RAW_DOTTED_KEY_REGEX);
}

test('BrainTrain real-browser bilingual onboarding, canvas exercise, 4 tabs, dark theme, and reload persistence', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  await page.goto('/');

  // 1. Hungarian Welcome screen (no login/paywall)
  await expect(page.getByTestId('onboarding-welcome-stage')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hu');
  await expect(page.getByTestId('onboarding-start-btn')).toContainText(
    'Edzés indítása',
  );
  await assertCleanScreen(page);

  // 2. Onboarding quickstart -> Age -> Skip Assessment -> Report -> Cycle Setup
  await page.getByTestId('onboarding-quickstart-btn').click();
  await expect(page.getByTestId('onboarding-age-stage')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('age-group-btn-3').click();
  await page.getByTestId('age-continue-btn').click();
  await expect(page.getByTestId('onboarding-assessment-stage')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('assessment-skip-btn').click();
  await expect(page.getByTestId('onboarding-report-stage')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('report-continue-btn').click();
  await expect(page.getByTestId('onboarding-cycle-setup-stage')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('finish-setup-btn').click();

  // 3. 4-tab AppShell in Hungarian
  await expect(page.getByTestId('training-tab')).toBeVisible();
  await expect(page.getByTestId('nav-tab-training')).toContainText('Edzés');
  await expect(page.getByTestId('nav-tab-extras')).toContainText('Extrák');
  await expect(page.getByTestId('nav-tab-evaluation')).toContainText(
    'Kiértékelés',
  );
  await expect(page.getByTestId('nav-tab-profile')).toContainText('Profil');
  await assertCleanScreen(page);

  // 4. Toggle language to English
  await page.getByTestId('lang-en').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('nav-tab-training')).toContainText('Training');
  await expect(page.getByTestId('nav-tab-extras')).toContainText('Extras');
  await expect(page.getByTestId('nav-tab-evaluation')).toContainText(
    'Evaluation',
  );
  await expect(page.getByTestId('nav-tab-profile')).toContainText('Profile');
  await expect(page).toHaveTitle(/BrainTrain/);
  await assertCleanScreen(page);

  // 5. Launch exercise -> verify 2D Canvas mounts -> exit cleanly back to shell
  await page.getByTestId('session-footer-cta').click();
  await expect(page.getByTestId('pre-workout-screen')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('pre-start-btn').click();
  const canvas = page.getByTestId('exercise-canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(100);
  expect(box!.height).toBeGreaterThan(100);

  await page.getByTestId('hud-stop-btn').click();
  await page.getByTestId('hud-quit-confirm-btn').click();
  await expect(page.getByTestId('training-tab')).toBeVisible();

  // 6. Visit Extras, Evaluation, Profile & enable Dark mode
  await page.getByTestId('nav-tab-extras').click();
  await expect(page.getByTestId('extras-tab')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('nav-tab-evaluation').click();
  await expect(page.getByTestId('evaluation-tab')).toBeVisible();
  await assertCleanScreen(page);

  await page.getByTestId('nav-tab-profile').click();
  await expect(page.getByTestId('profile-tab')).toBeVisible();
  await page.getByTestId('theme-dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await assertCleanScreen(page);

  // 7. Reload page -> persistence check (still onboarded, EN, dark theme)
  await page.reload();
  await expect(page.getByTestId('training-tab')).toBeVisible();
  await expect(page.getByTestId('onboarding-welcome-stage')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
