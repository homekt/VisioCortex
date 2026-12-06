import { expect, test } from '@playwright/test';

test.describe('Legal Notice & Third-Party Licenses Modal', () => {
  test('displays trilingual disclaimer and runtime licenses, including offline', async ({
    page,
    context,
  }) => {
    await page.goto('/');

    // Open modal in default zh-TW
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('btn-about-notice').click();
    const modal = page.getByTestId('legal-notice-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('並非醫療診斷工具');

    // Switch to Third-Party Licenses tab
    await page.getByTestId('tab-legal-licenses').click();
    await expect(modal).toContainText('dexie');
    await expect(modal).toContainText('Apache-2.0 NOTICE (Dexie.js)');
    await expect(modal).toContainText('react');

    // Close via Escape
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Wait for SW precache ready
    await expect(
      page.locator('[data-testid="offline-badge"][data-offline-ready="true"]'),
    ).toBeVisible({ timeout: 30_000 });

    // Switch to English and verify
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('lang-en').click();
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('btn-about-notice').click();
    await expect(modal).toContainText('not a validated clinical assessment');
    await page.getByTestId('btn-close-legal-modal').click();

    // Switch to Japanese and verify offline
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('lang-ja').click();
    await context.setOffline(true);
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('btn-about-notice').click();
    await expect(modal).toContainText('臨床的に検証された検査や診断機器ではありません');
    await page.getByTestId('btn-close-legal-modal').click();
    await context.setOffline(false);
  });
});
