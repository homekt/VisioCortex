import { expect, test } from '@playwright/test';
import type { SessionRecord } from '../../src/core/types';

const fixture: SessionRecord = {
  sessionId: '00000000-0000-4000-8000-000000000101',
  moduleId: 'schulte',
  variant: 'grid_5x5',
  startedAt: '2026-01-10T09:00:00.000Z',
  durationMs: 18000,
  primaryMetricName: 'completionTimeMs',
  primaryMetricValue: 18000,
  viewportWidth: 1440,
  viewportHeight: 900,
  inputProfile: 'mouse',
  accuracy: null,
  meanReactionTimeMs: null,
  qualityFlags: { hadFrameDrop: false, hadVisibilityHidden: false, hadAudioFallback: false },
  metadata: { errorCount: 0 },
  trials: [],
};

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  for (const withRecord of [false, true]) {
    test(`FDDW captures ${viewport.width}x${viewport.height}, ${withRecord ? 'with record' : 'empty'}`, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.getByTestId('offline-badge')).toHaveAttribute('data-offline-ready', 'true', { timeout: 30000 });
      if (withRecord) {
        await page.evaluate((record) => new Promise<void>((resolve, reject) => {
          const request = indexedDB.open('CognitiveTrainerDB');
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('sessions', 'readwrite');
            tx.objectStore('sessions').add(record);
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onabort = () => { db.close(); reject(tx.error); };
          };
        }), fixture);
        await page.reload();
        await expect(page.locator('main tbody tr')).toHaveCount(1);
      }

      const primary = page.locator('#launch-schulte-primary');
      const dashboardTitle = page.getByRole('heading', { name: 'Personal Cognitive Dashboard' });
      await expect(dashboardTitle).toBeVisible();
      // Baseline and candidate use the same no-record or seeded-record setup.
      if (await primary.count()) {
        if (withRecord) await expect(page.getByTestId('latest-session')).toBeVisible();
        else await expect(page.getByText('No training records yet', { exact: true })).toBeVisible();
      }
      await page.screenshot({ path: info.outputPath('home.png') });
      if (await primary.count()) await primary.click();
      else await page.getByRole('button', { name: 'Start Training & Guide' }).click();
      await expect(page.getByTestId('schulte-start')).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: info.outputPath('schulte.png') });
    });
  }
}
