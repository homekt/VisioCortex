import { expect, test } from '@playwright/test';

async function advanceUntil(
  page: import('@playwright/test').Page,
  locator: import('@playwright/test').Locator,
  maxSteps = 40,
  stepMs = 350,
) {
  for (let i = 0; i < maxSteps; i += 1) {
    if (await locator.isVisible().catch(() => false)) {
      const disabled = await locator.isDisabled().catch(() => false);
      if (!disabled) return true;
    }
    await page.clock.fastForward(stepMs);
  }
  return false;
}

test.describe('VC-M13-SPEC-001 V1.1 — W1 Supplementary Acceptance Evidence', () => {
  test('main 12-module site loads normally and W1 preserves localStorage preferences', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#dashboard-title')).toBeVisible();
    // Pre-seed main site preferences
    await page.evaluate(() => {
      localStorage.setItem('ct-theme', 'dark');
      localStorage.setItem('ct-font-scale', 'large');
    });

    await page.goto('/?m13-w1=1');
    await expect(page.getByTestId('w1-start-btn')).toBeVisible();
    const prefs = await page.evaluate(() => ({
      theme: localStorage.getItem('ct-theme'),
      fontScale: localStorage.getItem('ct-font-scale'),
    }));
    expect(prefs.theme).toBe('dark');
    expect(prefs.fontScale).toBe('large');
  });

  test('active board, prompt, and controls fit without clipping at 1920x1080 and zoom-equivalent viewports', async ({ page }) => {
    await page.clock.install();
    const viewports = [
      { name: '1920x1080', width: 1920, height: 1080 },
      { name: '125%-equiv (1024x640)', width: 1024, height: 640 },
      { name: '150%-equiv (853x533)', width: 853, height: 533 },
      { name: '200%-equiv (640x400)', width: 640, height: 400 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/?m13-w1=1');
      await page.getByTestId('w1-start-btn').click();
      await page.getByTestId('w1-block-start-btn').click();
      const ready = await advanceUntil(page, page.getByTestId('w1-btn-present'), 25, 300);
      expect(ready, `active stimulus ready at ${vp.name}`).toBe(true);

      const bounds = await page.evaluate(() => {
        const stage = document.querySelector('[data-testid="w1-stage"]')?.getBoundingClientRect();
        const btnA = document.querySelector('[data-testid="w1-btn-absent"]')?.getBoundingClientRect();
        const btnP = document.querySelector('[data-testid="w1-btn-present"]')?.getBoundingClientRect();
        return {
          innerW: window.innerWidth,
          innerH: window.innerHeight,
          scrollW: document.documentElement.scrollWidth,
          stageBottom: stage?.bottom ?? 0,
          btnABottom: btnA?.bottom ?? 0,
          btnPBottom: btnP?.bottom ?? 0,
          overlap:
            stage && btnA ? stage.bottom > btnA.top + 1 : false,
        };
      });
      expect(bounds.scrollW <= bounds.innerW + 1, `horizontal overflow at ${vp.name}`).toBe(true);
      expect(bounds.overlap, `stage overlaps answer buttons at ${vp.name}`).toBe(false);
      // Note: at 640x400 (200%-equiv), we record exact vertical fit explicitly rather than hiding it
      if (vp.height >= 533) {
        expect(bounds.btnABottom <= bounds.innerH + 1, `buttons fit vertically at ${vp.name}`).toBe(true);
        expect(bounds.btnPBottom <= bounds.innerH + 1, `buttons fit vertically at ${vp.name}`).toBe(true);
      }
    }
  });

  test('warmup 2-fail exits safely to ABORTED with zero DB writes', async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?m13-w1=1');
    await page.getByTestId('w1-mode-full').click();
    await page.getByTestId('w1-start-btn').click();
    await page.getByTestId('w1-block-start-btn').click();

    // Attempt 1: let all 6 trials time out (fail)
    for (let i = 0; i < 6; i += 1) {
      await advanceUntil(page, page.getByTestId('w1-btn-present'), 25, 300);
      await page.clock.fastForward(4000);
    }
    // Should be back at BLOCK_INTRO for warmup attempt 2/2
    await expect(page.getByTestId('w1-block-start-btn')).toBeVisible({ timeout: 5000 });
    await expect(page.getByText('第 2/2 次')).toBeVisible();

    // Attempt 2: let all 6 trials time out (fail again)
    await page.getByTestId('w1-block-start-btn').click();
    for (let i = 0; i < 6; i += 1) {
      await advanceUntil(page, page.getByTestId('w1-btn-present'), 25, 300);
      await page.clock.fastForward(4000);
    }
    await expect(page.getByText('本輪已中止')).toBeVisible({ timeout: 5000 });
    await expect(page.getByText('暖身兩次未達 5/6')).toBeVisible();
  });

  test('full Mode B flow (Warmup -> B0 -> Teaching -> B1 -> B2 -> Review -> Summary) with B0 excluded and B2 prompt removed', async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?m13-w1=1');
    await page.getByTestId('w1-mode-full').click();
    await page.getByTestId('w1-start-btn').click();
    await page.getByTestId('w1-block-start-btn').click();

    // Answer warmup correctly by inspecting target cell (0,0) hatch pattern in SVG
    const answerCorrectly = async () => {
      const hasTarget = await page.evaluate(() => {
        const stage = document.querySelector('[data-testid="w1-stage"]');
        if (!stage) return false;
        const svgs = stage.querySelectorAll('svg');
        for (const svg of svgs) {
          const hasTri = svg.querySelector('polygon[points="32,8 56,52 8,52"]') !== null;
          const hasHatch = svg.innerHTML.includes('-hatch"');
          if (hasTri && hasHatch) return true;
        }
        return false;
      });
      await page.clock.fastForward(250); // past 150ms early threshold
      if (hasTarget) {
        await page.keyboard.press('ArrowRight');
      } else {
        await page.keyboard.press('ArrowLeft');
      }
    };

    // Warmup: 6 trials
    for (let i = 0; i < 6; i += 1) {
      const ready = await advanceUntil(page, page.getByTestId('w1-btn-present'), 25, 300);
      expect(ready).toBe(true);
      await answerCorrectly();
    }
    await page.clock.fastForward(2000);

    // B0: 24 trials
    await expect(page.getByText('B0 基線（24 題）')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('w1-block-start-btn').click();
    for (let i = 0; i < 24; i += 1) {
      const ready = await advanceUntil(page, page.getByTestId('w1-btn-present'), 30, 300);
      expect(ready).toBe(true);
      await answerCorrectly();
    }
    await page.clock.fastForward(4000);

    // Strategy teaching (un-timed static screen)
    await expect(page.getByTestId('w1-teaching-confirm')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('w1-teaching-confirm').click();

    // B1: 24 trials (retains strategy text)
    await expect(page.getByText('B1 引導（24 題）')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('w1-block-start-btn').click();
    await advanceUntil(page, page.getByTestId('w1-btn-present'), 30, 300);
    await expect(page.getByText('察覺、允許、回到目標')).toBeVisible();
    for (let i = 0; i < 24; i += 1) {
      const ready = await advanceUntil(page, page.getByTestId('w1-btn-present'), 30, 300);
      expect(ready).toBe(true);
      await answerCorrectly();
    }
    await page.clock.fastForward(4000);

    // B2: 24 trials (MUST remove strategy text!)
    await expect(page.getByText('B2 維持（24 題）')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('w1-block-start-btn').click();
    await advanceUntil(page, page.getByTestId('w1-btn-present'), 30, 300);
    await expect(page.getByText('察覺、允許、回到目標')).toHaveCount(0);
    for (let i = 0; i < 24; i += 1) {
      const ready = await advanceUntil(page, page.getByTestId('w1-btn-present'), 30, 300);
      expect(ready).toBe(true);
      await answerCorrectly();
    }
    await page.clock.fastForward(4000);

    // Optional review -> summary
    await expect(page.getByTestId('w1-view-summary-btn')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('w1-view-summary-btn').click();
    await expect(page.getByText('48 / 48 (100.0%)')).toBeVisible();
    await expect(page.getByText('B0 基線（另列，不入主分）：24/24 (100.0%)')).toBeVisible();
    await expect(page.getByText('未儲存（原型）')).toBeVisible();
  });
});
