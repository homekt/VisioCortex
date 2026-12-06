/**
 * 程式名稱：offline.spec.ts
 * 生成日期：2026-12-05
 * 生成時間：16:00
 * 程式用途：驗證離線冷重啟、完整執行舒爾特方格與 Dual N-Back 寫入 IndexedDB 及桌面/手機視口零溢出
 */

import { expect, test } from '@playwright/test';

test.describe('Cognitive Trainer PWA Offline & Responsive E2E', () => {
  test('cold-restarts offline after SW precache and runs Schulte + Dual N-Back into IndexedDB', async ({
    context,
  }) => {
    const errors: string[] = [];
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto('/');
    await expect(
      page.locator('[data-testid="offline-badge"][data-offline-ready="true"]'),
    ).toBeVisible({ timeout: 30_000 });

    // Close page, go offline, then open brand-new page (cold restart offline)
    await page.close();
    await context.setOffline(true);

    const offlinePage = await context.newPage();
    offlinePage.on('pageerror', (err) => errors.push(`offline pageerror: ${err.message}`));
    offlinePage.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`offline console.error: ${msg.text()}`);
      }
    });

    await offlinePage.goto('/');
    await expect(
      offlinePage.getByRole('heading', { name: '個人認知儀表板' }),
    ).toBeVisible();

    // 1. Run Schulte 3x3 completely offline and verify guide + history UI
    await offlinePage.getByTestId('nav-schulte').click();
    await expect(offlinePage.getByTestId('module-guide-card')).toBeVisible();
    await expect(offlinePage.getByTestId('module-history-card')).toBeVisible();
    await offlinePage.getByTestId('schulte-variant').selectOption('grid_3x3');
    await offlinePage.getByTestId('schulte-start').click();
    await expect(offlinePage.getByTestId('schulte-cell-1')).toBeEnabled();

    for (let num = 1; num <= 9; num++) {
      await offlinePage.getByTestId(`schulte-cell-${num}`).dispatchEvent('pointerdown', {
        pointerType: 'mouse',
      });
    }
    await expect(offlinePage.getByTestId('schulte-summary')).toBeVisible({ timeout: 10_000 });
    await expect(offlinePage.getByTestId('session-saved-badge')).toBeVisible();
    await expect(offlinePage.getByTestId('module-history-card')).toContainText('共 1 筆紀錄');

    // 2. Run Dual N-Back (N=1, fast 400ms pace) completely offline
    await offlinePage.getByTestId('nav-dual-n-back').click();
    await offlinePage.getByTestId('dnb-n-select').selectOption('1');
    await offlinePage.getByTestId('dnb-pace').selectOption('400');
    await offlinePage.getByTestId('dnb-start').click();

    // Wait briefly then send keyboard match presses during active trials
    await offlinePage.waitForTimeout(1500);
    await offlinePage.keyboard.press('KeyA');
    await offlinePage.keyboard.press('KeyL');

    await expect(offlinePage.getByTestId('dnb-summary')).toBeVisible({ timeout: 30_000 });

    // Verify both records exist in IndexedDB CognitiveTrainerDB.sessions
    const savedModules = await offlinePage.evaluate(async () => {
      return new Promise<string[]>((resolve, reject) => {
        const req = indexedDB.open('CognitiveTrainerDB');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('sessions', 'readonly');
          const store = tx.objectStore('sessions');
          const getAll = store.getAll();
          getAll.onsuccess = () => {
            const rows = getAll.result as { moduleId: string }[];
            resolve(rows.map((r) => r.moduleId));
          };
          getAll.onerror = () => reject(getAll.error);
        };
      });
    });

    expect(savedModules).toContain('schulte');
    expect(savedModules).toContain('dual-n-back');
    expect(errors).toEqual([]);
  });

  test('supports Pause, Resume, Abandon (no DB write), and Return to Home mid-session', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/');
    await page.getByTestId('nav-schulte').click();
    await page.getByTestId('schulte-variant').selectOption('grid_3x3');
    await page.getByTestId('schulte-start').click();
    await expect(page.getByTestId('schulte-cell-1')).toBeEnabled();

    // Click cell 1 then Pause
    await page.getByTestId('schulte-cell-1').dispatchEvent('pointerdown', {
      pointerType: 'mouse',
    });
    await page.getByTestId('btn-pause-toggle').dispatchEvent('pointerdown', {
      pointerType: 'mouse',
    });
    await expect(page.getByTestId('pause-overlay')).toBeVisible();
    await expect(page.getByTestId('schulte-cell-2')).toHaveCount(0);

    // Resume from overlay, then Abandon without saving
    await page.getByTestId('btn-resume-overlay').dispatchEvent('pointerdown', {
      pointerType: 'mouse',
    });
    await expect(page.getByTestId('pause-overlay')).toBeHidden();
    await expect(page.getByTestId('schulte-cell-2')).toBeEnabled();

    await page.getByTestId('btn-abandon-session').dispatchEvent('pointerdown', {
      pointerType: 'mouse',
    });
    await expect(page.getByTestId('schulte-start')).toBeVisible();

    // Start again and Return to Home mid-session
    await page.getByTestId('schulte-start').click();
    await expect(page.getByTestId('schulte-cell-1')).toBeEnabled();
    await page.getByTestId('btn-return-home').click();
    await expect(page.getByRole('heading', { name: '個人認知儀表板' })).toBeVisible();

    const sessionCount = await page.evaluate(async () => {
      return new Promise<number>((resolve, reject) => {
        const req = indexedDB.open('CognitiveTrainerDB');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('sessions')) {
            resolve(0);
            return;
          }
          const tx = db.transaction('sessions', 'readonly');
          const countReq = tx.objectStore('sessions').count();
          countReq.onsuccess = () => resolve(countReq.result);
          countReq.onerror = () => reject(countReq.error);
        };
      });
    });

    expect(sessionCount).toBe(0);
    expect(errors).toEqual([]);
  });

  test('supports Schulte Voronoi shape options, Dark Mode persistence, and XLarge font scaling without mobile overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/');

    // Measure normal nav font size, then switch to XLarge font scale
    const normalNavSize = await page
      .getByTestId('nav-schulte')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {

      await page.getByTestId('ui-settings').click();

    }

    await page.getByTestId('font-scale-xlarge').click();
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');
    const xlargeNavSize = await page
      .getByTestId('nav-schulte')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(xlargeNavSize).toBeGreaterThan(normalNavSize);

    // Toggle Dark Mode and verify persistence across reload
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('btn-theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');

    // Navigate to Schulte and select Hexagon Voronoi 16 cells
    await page.getByTestId('nav-schulte').click();
    await page.getByTestId('schulte-mode-voronoi').click();
    await page.getByTestId('voronoi-shape-hexagon').click();
    await page.getByTestId('voronoi-count-16').click();
    await page.getByTestId('schulte-start').click();
    await expect(page.getByTestId('schulte-cell-1')).toBeVisible();
    await expect(page.getByTestId('schulte-cell-16')).toBeVisible();

    // Return to dashboard and check zero overflow at Mobile 390x844 even with XLarge font
    await page.getByTestId('btn-return-home').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('heading', { name: '個人認知儀表板' })).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test('has zero horizontal overflow at Desktop (1440x900) and Mobile (390x844)', async ({
    page,
  }) => {
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page.getByRole('heading', { name: '個人認知儀表板' })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }
  });
});
