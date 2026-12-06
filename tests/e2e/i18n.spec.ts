/**
 * 程式名稱：i18n.spec.ts
 * 生成日期：2026-12-05
 * 生成時間：21:55
 * 程式用途：驗證繁中／英語／日語切換、持久化、Stroop 詞彙、RSVP 日語題庫及行動視口零水平溢出
 */

import { expect, test } from '@playwright/test';

test.use({ actionTimeout: 10000 });

test.describe('Multilingual Support (zh-TW / en / ja)', () => {
  test('switches between zh-TW, en, and ja, persists after reload, and checks mobile overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto('/');

    // 1. Default zh-TW
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.getByRole('heading', { name: '個人認知儀表板' })).toBeVisible();

    // Wait for SW precache ready so offline-badge is in its emerald state, then test Dark Mode contrast
    await expect(
      page.locator('[data-testid="offline-badge"][data-offline-ready="true"]'),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('ui-settings').click();
    await page.getByTestId('btn-theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    const contrastRatio = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="offline-badge"]') as HTMLElement | null;
      if (!el) return 0;
      const parseRgb = (cssColor: string): [number, number, number] => {
        const m = cssColor.match(/\d+/g);
        if (!m || m.length < 3) return [0, 0, 0];
        return [Number(m[0]), Number(m[1]), Number(m[2])];
      };
      const relLum = ([r, g, b]: [number, number, number]): number => {
        const toLin = (c: number) => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      };
      const style = window.getComputedStyle(el);
      const l1 = relLum(parseRgb(style.color));
      const l2 = relLum(parseRgb(style.backgroundColor));
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    });
    expect(contrastRatio).toBeGreaterThanOrEqual(4.5);

    // Toggle back to light mode
    await page.getByTestId('btn-theme-toggle').click();

    // 2. Switch to English
    await page.getByTestId('lang-en').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { name: 'Personal Cognitive Dashboard' })).toBeVisible();

    await page.getByTestId('nav-stroop').click();
    await expect(page.getByRole('heading', { name: '4. Stroop Test' })).toBeVisible();
    await expect(page.getByTestId('module-guide-card')).toContainText(
      'Scientific Principle & Training Guide',
    );
    await page.getByTestId('btn-auto-demo').click();
    await expect(page.getByTestId('auto-demo-banner')).toBeVisible();
    await expect(page.getByTestId('auto-demo-caption')).toContainText(/Rule:|Trial \d|Word reads/);
    await expect(page.getByRole('button', { name: /RED \(R \/ 1\)/ })).toBeVisible();
    await page.getByTestId('btn-demo-stop').click();

    // Check English mobile 390x844 zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const enMobileOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(enMobileOverflow).toBe(false);

    // Restore desktop viewport
    await page.setViewportSize({ width: 1280, height: 800 });

    // 3. Switch to Japanese via settings
    await page.getByTestId('ui-settings').click();
    await page.getByTestId('lang-ja').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.getByRole('heading', { name: /ストループ検査/ })).toBeVisible();
    await expect(page.getByTestId('module-guide-card')).toContainText(
      '認知科学的原理とトレーニング方法',
    );

    await page.getByTestId('btn-auto-demo').click();
    await expect(page.getByTestId('auto-demo-caption')).toContainText(/ルール：|第 \d+ 問|文字は/);
    await expect(page.getByRole('button', { name: /赤 \(R \/ 1\)/ })).toBeVisible();
    await page.getByTestId('btn-demo-stop').click();

    // Check Japanese RSVP built-in passages
    await page.getByTestId('nav-rsvp').click();
    await expect(page.getByLabel('内蔵文章を選択')).toContainText('注意力とワーキングメモリの日常訓練');

    // Check Japanese mobile 390x844 zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const jaMobileOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(jaMobileOverflow).toBe(false);

    // 4. Switch to Spanish and verify RSVP, mobile overflow, and reload persistence
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByTestId('ui-settings').click();
    await page.getByTestId('lang-es').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByLabel('Seleccionar texto integrado')).toContainText(
      'Atención y memoria de trabajo en la práctica diaria',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    const esMobileOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(esMobileOverflow).toBe(false);

    // 5. Reload and verify persistence of Spanish locale
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('heading', { name: 'Panel cognitivo personal' })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
