import { test, type Page } from '@playwright/test';

async function login(page: Page) {
  await page.goto('/login');
  await page.evaluate(() =>
    localStorage.setItem('hp_onboarding_done', JSON.stringify({ main: true })),
  );
  await page.fill('input[type="email"]', 'owner@agencia-demo.com');
  await page.fill('input[type="password"]', 'password123');
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/);
}

test('verify reports has fiscal calc block', async ({ page }) => {
  await login(page);
  await page.goto('/informes');
  await page.waitForTimeout(1500);
  await page.setViewportSize({ width: 1440, height: 2400 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'visual-eyes/snapshots/check/informes-tall.png', fullPage: false });
});
