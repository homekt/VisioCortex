import { expect, test } from '@playwright/test';

test('keyboard demo, start, abandon and return preserve the dashboard entry', async ({ page }) => {
  await page.goto('/');
  const launch = page.locator('#launch-schulte-primary');
  await expect(launch).toBeInViewport();
  await launch.focus();
  await page.keyboard.press('Enter');
  const demo = page.getByTestId('btn-auto-demo');
  await expect(page.locator('[data-training-focus]')).toBeFocused();
  await demo.focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('auto-demo-banner')).toBeVisible();
  await expect(page.getByTestId('btn-stop-demo-bar')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('auto-demo-banner')).toHaveCount(0);
  await expect(demo).toBeFocused();

  const start = page.getByTestId('schulte-start');
  await start.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('schulte-cell-1')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('schulte-cell-1')).toHaveCount(0);
  await page.getByTestId('btn-return-home').first().click();
  await expect(launch).toBeFocused();
  await expect(page.getByTestId('latest-session')).toHaveCount(0);
  await expect(page.getByText('尚無訓練紀錄', { exact: true })).toBeVisible();
});

test('reports failed history reads and lets users recover', async ({ page }) => {
  await page.addInitScript(() => {
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args: Parameters<IDBDatabase['transaction']>) {
      const names = typeof args[0] === 'string' ? [args[0]] : Array.from(args[0]);
      if (this.name === 'CognitiveTrainerDB' && names.includes('sessions') &&
          (args[1] === 'readonly' || args[1] === undefined) &&
          names.length === 1 && !document.documentElement.hasAttribute('data-fixture-recovered')) {
        throw new DOMException('Synthetic session read failure', 'UnknownError');
      }
      return transaction.apply(this, args);
    };
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('無法讀取本機訓練紀錄');
  await page.evaluate(() => { document.documentElement.dataset.fixtureRecovered = 'true'; });
  await page.getByRole('button', { name: '重試', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('尚無訓練紀錄', { exact: true })).toBeVisible();
});

test('settings and the primary action are reachable at narrow width across four languages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const settings = page.getByTestId('ui-settings');
  await settings.press('Enter');
  await page.getByTestId('btn-theme-toggle').click();
  await page.getByTestId('font-scale-xlarge').click();
  for (const locale of ['en', 'ja', 'es', 'zh-TW']) {
    await page.getByTestId(`lang-${locale}`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await expect(page.locator('#launch-schulte-primary')).toBeInViewport();
  await page.locator('#launch-schulte-primary').click();
  const start = page.getByTestId('schulte-start');
  await expect(start).toBeInViewport();
  await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');
});
