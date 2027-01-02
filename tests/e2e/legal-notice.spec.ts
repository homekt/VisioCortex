import { expect, test } from '@playwright/test';

test.describe('Legal Notice & Third-Party Licenses Modal', () => {
  test('displays trilingual disclaimer and runtime licenses, including offline', async ({
    page,
    context,
  }) => {
    await page.goto('/');

    // Open modal in default English
    await page.getByTestId('btn-about-notice').click();
    const modal = page.getByTestId('legal-notice-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('not a validated clinical assessment');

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

    // Switch to Traditional Chinese and verify
    await page.getByTestId('lang-zh-TW').click();
    await page.getByTestId('btn-about-notice').click();
    await expect(modal).toContainText('並非醫療診斷工具');
    await page.getByTestId('btn-close-legal-modal').click();

    // Switch to Japanese and verify offline
    await page.getByTestId('lang-ja').click();
    await context.setOffline(true);
    await page.getByTestId('btn-about-notice').click();
    await expect(modal).toContainText('臨床的に検証された検査や診断機器ではありません');
    await page.getByTestId('btn-close-legal-modal').click();
    await context.setOffline(false);
  });
});
