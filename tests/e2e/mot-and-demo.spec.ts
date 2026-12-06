/**
 * 程式名稱：mot-and-demo.spec.ts
 * 生成日期：2026-12-05
 * 生成時間：21:25
 * 程式用途：驗證 MOT 多目標追蹤圖形繪製與動畫、深色模式切換重繪及九大模組自動展示零資料庫污染
 */

import { expect, test } from '@playwright/test';

const ALL_MODULES = [
  'schulte',
  'mot',
  'tmt',
  'stroop',
  'flanker',
  'sdmt',
  'dual-n-back',
  'corsi',
  'rsvp',
] as const;

test.describe('MOT Graphics & All-Module Auto-Demo', () => {
  test('renders MOT balls in IDLE, Dark Mode, and animates during MOVE', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/');
    await page.getByTestId('nav-mot').click();

    const canvas = page.getByTestId('mot-canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(100);

    // Wait a frame for initial IDLE preview draw
    await page.waitForTimeout(150);

    const inspectCanvas = async () => {
      return page.evaluate(() => {
        const el = document.querySelector('[data-testid="mot-canvas"]') as HTMLCanvasElement | null;
        if (!el) return null;
        const ctx = el.getContext('2d');
        if (!ctx) return null;
        const data = ctx.getImageData(0, 0, el.width, el.height).data;
        const colors = new Set<string>();
        for (let i = 0; i < data.length; i += 16) {
          colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
          if (colors.size >= 12) break;
        }
        const corner = ctx.getImageData(2, 2, 1, 1).data;
        return {
          distinctCount: colors.size,
          cornerRgb: [corner[0]!, corner[1]!, corner[2]!],
          dataUrl: el.toDataURL(),
        };
      });
    };

    const lightSnapshot = await inspectCanvas();
    expect(lightSnapshot).not.toBeNull();
    expect(lightSnapshot!.distinctCount).toBeGreaterThanOrEqual(3);

    // Toggle Dark Mode and verify MOT canvas repaints with dark background
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('btn-theme-toggle').click();
    await page.waitForTimeout(150);

    const darkSnapshot = await inspectCanvas();
    expect(darkSnapshot).not.toBeNull();
    expect(darkSnapshot!.distinctCount).toBeGreaterThanOrEqual(3);
    expect(darkSnapshot!.cornerRgb[0]).toBeLessThan(40);
    expect(darkSnapshot!.cornerRgb[1]).toBeLessThan(50);
    expect(darkSnapshot!.cornerRgb[2]).toBeLessThan(60);

    // Toggle back to Light Mode
    if (await page.getByTestId('ui-settings').evaluate((trigger) => !(trigger.parentElement as HTMLDetailsElement).open)) {
      await page.getByTestId('ui-settings').click();
    }
    await page.getByTestId('btn-theme-toggle').click();
    await page.waitForTimeout(150);

    // Start MOT session and verify moving animation draws distinct frames after 2000ms CUE
    await page.getByTestId('mot-start').dispatchEvent('pointerdown', { pointerType: 'mouse' });
    await page.waitForTimeout(2400);

    const frameA = await inspectCanvas();
    await page.waitForTimeout(400);
    const frameB = await inspectCanvas();

    expect(frameA).not.toBeNull();
    expect(frameB).not.toBeNull();
    expect(frameA!.dataUrl).not.toEqual(frameB!.dataUrl);
    expect(errors).toEqual([]);
  });

  test('runs Auto-Demo on all 9 modules cleanly with zero IndexedDB writes', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/');

    for (const moduleId of ALL_MODULES) {
      await page.getByTestId(`nav-${moduleId}`).click();
      const demoBtn = page.getByTestId('btn-auto-demo');
      await expect(demoBtn).toBeVisible();
      await demoBtn.click();

      const banner = page.getByTestId('auto-demo-banner');
      await expect(banner).toBeVisible();

      const caption = page.getByTestId('auto-demo-caption');
      await expect(caption).toBeVisible();
      const text = await caption.innerText();
      expect(text.trim().length).toBeGreaterThan(0);

      await page.waitForTimeout(700);
      await page.getByTestId('btn-demo-stop').click();
      await expect(banner).toBeHidden();
    }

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
});
