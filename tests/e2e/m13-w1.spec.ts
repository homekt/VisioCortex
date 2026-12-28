import { expect, test } from '@playwright/test';

test.describe('VC-M13-SPEC-001 V1.1 — W1 Mode B Prototype', () => {
  test('renders setup cleanly on desktop & mobile with no horizontal overflow', async ({ page }) => {
    for (const vp of [
      { width: 320, height: 700 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/?m13-w1=1');
      await expect(page.getByTestId('w1-start-btn')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect(overflow, `horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    // Check dark mode + xlarge font scale
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('w1-theme-toggle').click();
    await page.getByTestId('w1-font-scale').selectOption('xlarge');
    await expect(page.getByTestId('w1-start-btn')).toBeVisible();
    const overflowXlarge = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(overflowXlarge).toBe(false);
  });

  test('runs paced compare block, handles pause/resume, and writes zero DB records', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?m13-w1=1');

    await page.getByTestId('w1-mode-compare').click();
    await page.getByTestId('w1-pace-paced').click();
    await page.getByTestId('w1-marker-toggle').check();
    await page.getByTestId('w1-start-btn').click();
    await page.getByTestId('w1-block-start-btn').click();

    // Wait for countdown (3s) + first prep (500ms) -> active stimulus
    await expect(page.getByTestId('w1-btn-present')).toBeEnabled({ timeout: 8000 });

    // Pause via Esc and verify stimulus masked
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('w1-resume-btn')).toBeVisible();
    await expect(page.getByTestId('w1-stage')).toHaveCount(0);

    // Resume and wait for countdown
    await page.getByTestId('w1-resume-btn').click();
    await expect(page.getByTestId('w1-btn-present')).toBeEnabled({ timeout: 8000 });

    // Confirm W1 wrote zero sessions to IndexedDB
    const dbCount = await page.evaluate(async () => {
      return new Promise<number>((resolve) => {
        const req = indexedDB.open('CognitiveTrainerDB');
        req.onerror = () => resolve(0);
        req.onsuccess = () => {
          const idb = req.result;
          if (!idb.objectStoreNames.contains('sessions')) {
            idb.close();
            resolve(0);
            return;
          }
          const tx = idb.transaction('sessions', 'readonly');
          const countReq = tx.objectStore('sessions').count();
          countReq.onsuccess = () => {
            idb.close();
            resolve(countReq.result);
          };
          countReq.onerror = () => {
            idb.close();
            resolve(0);
          };
        };
      });
    });
    expect(dbCount).toBe(0);
  });
});
