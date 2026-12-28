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
  await expect(page.getByTestId('auto-demo-instructions')).toContainText('展示時不用作答');
  await expect(page.getByTestId('btn-demo-stop')).toBeFocused();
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
  await expect(page.getByTestId('ui-preferences')).toBeVisible();
  await page.getByTestId('btn-theme-toggle').click();
  await page.getByTestId('font-scale-xlarge').click();
  for (const locale of ['en', 'ja', 'es', 'zh-TW']) {
    await page.getByTestId(`lang-${locale}`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await expect(page.locator('#launch-schulte-primary')).toBeInViewport();
  await page.locator('#launch-schulte-primary').click();
  const start = page.getByTestId('schulte-start');
  await expect(start).toBeInViewport();
  await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');
});

test('preferences and a 9×9 board reflow when the same browser viewport changes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#launch-schulte-primary').click();
  await page.getByTestId('schulte-variant').selectOption('grid_9x9');
  const grid = page.getByTestId('schulte-grid');
  for (const viewport of [
    { width: 320, height: 720 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 844, height: 390 },
    { width: 1024, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(page.getByTestId('lang-zh-TW')).toBeVisible();
    await expect(page.getByTestId('btn-theme-toggle')).toBeVisible();
    await expect(page.getByTestId('font-scale-xlarge')).toBeVisible();
    const box = await grid.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(Math.abs(box!.height - box!.width)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }
});


test('centers the full demo stage on resize and restores the menu after completion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#launch-schulte-primary').click();
  const menu = page.getByTestId('app-top-menu');
  await expect(menu).toBeVisible();
  await page.getByTestId('btn-auto-demo').click();
  await expect(menu).toBeHidden();
  const stage = page.locator('[data-auto-demo-content]');
  const frame = page.locator('[data-auto-demo-stage]');
  const placement = () => {
    return stage.evaluate((stageNode) => {
      const bounds = stageNode.getBoundingClientRect();
      return { top: bounds.top, bottom: bounds.bottom, left: bounds.left, right: bounds.right };
    });
  };

  for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    await expect.poll(async () => {
      const available = await frame.boundingBox();
      const { top, bottom, left, right } = await placement();
      return Boolean(available && top >= available.y - 1 &&
        bottom <= size.height + 1 && left >= 0 && right <= size.width + 1 &&
        Math.abs(left + right - size.width) < 3 &&
        Math.abs(top + bottom - (2 * available.y + available.height)) < 3);
    }).toBe(true);
    await expect(page.getByTestId('auto-demo-caption')).toBeInViewport();
    await expect(page.getByTestId('btn-demo-stop')).toBeInViewport();
  }

  await expect(menu).toBeVisible({ timeout: 12000 });
  await expect(page.getByTestId('auto-demo-instructions')).toContainText('想再看一次');
  await page.getByTestId('btn-demo-replay').click();
  await expect(menu).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();
  await expect(page.getByTestId('btn-auto-demo')).toBeFocused();
});


test('the wide toolbar shares one row and thirteen module cards have meaningful glyphs', async ({ page }) => {
  await page.setViewportSize({ width: 1495, height: 920 });
  await page.goto('/');
  const preferences = page.getByTestId('ui-preferences');
  const utilities = page.getByTestId('toolbar-utilities');
  await expect(preferences).toBeVisible();
  const left = await preferences.boundingBox();
  const right = await utilities.boundingBox();
  expect(left).not.toBeNull();
  expect(right).not.toBeNull();
  expect(Math.abs(left!.y - right!.y)).toBeLessThanOrEqual(2);
  expect(left!.x + left!.width).toBeLessThan(right!.x);

  const catalog = page.locator('#training-modules');
  const icons = catalog.locator('[data-module-icon]');
  await expect(icons).toHaveCount(13);
  await expect(catalog.getByRole('heading', { level: 4 })).toHaveCount(13);
  const order = Array.from({ length: 13 }, (_, index) => index + 1);
  const moduleNumbers = (labels: string[]) =>
    labels.flatMap((label) => label.match(/^\s*(\d+)\./)?.[1] ?? []).map(Number);
  expect(moduleNumbers(await catalog.getByRole('heading', { level: 4 }).allTextContents())).toEqual(order);
  const navigation = page.getByRole('navigation', { name: '訓練模組導覽' });
  expect(moduleNumbers(await navigation.getByRole('button').allTextContents())).toEqual(order);
  expect(moduleNumbers(await page.getByLabel('選擇趨勢圖模組').getByRole('option').allTextContents())).toEqual(order);
  expect(await icons.evaluateAll((items) => new Set(
    items.map((item) => item.querySelector('svg')?.innerHTML),
  ).size)).toBe(13);
  await expect.poll(() => icons.evaluateAll((items) => items.every((item) => {
    const glyph = item.querySelector('use');
    return glyph !== null && glyph.getBBox().width > 5;
  }))).toBe(true);

  await page.getByTestId('btn-theme-toggle').click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByTestId('font-scale-xlarge').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(preferences).toBeVisible();
  await expect(utilities).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(catalog.locator('[data-module-icon="schulte"]')).toBeVisible();
  await catalog.locator('#launch-schulte').click();
  await expect(page.getByTestId('schulte-start')).toBeVisible();
});

test('training cards fill each row without clipping as the browser narrows', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.getByTestId('btn-theme-toggle').click();
  await page.getByTestId('font-scale-large').click();

  const getRows = () => page.locator('[data-training-category]').evaluateAll((grids) =>
    grids.map((grid) => {
      const rows = new Map<number, DOMRect[]>();
      const bounds = grid.getBoundingClientRect();
      for (const card of grid.querySelectorAll('article')) {
        const position = card.getBoundingClientRect();
        const top = Math.round(position.top);
        rows.set(top, [...(rows.get(top) ?? []), position]);
      }
      return Array.from(rows.values(), (cards) => ({
        count: cards.length,
        inside: cards.every((card) => card.left >= bounds.left - 1 && card.right <= bounds.right + 1),
        fillsRow: Math.abs(cards[0]!.left - bounds.left) < 1 &&
          Math.abs(cards.at(-1)!.right - bounds.right) < 1 &&
          cards.every((card) => Math.abs(card.width - cards[0]!.width) < 1),
      }));
    }),
  );

  // Browser zoom reduces the available CSS viewport without changing the physical display.
  for (const [width, expected] of [
    [1920, [[3], [5], [4], [1]]],
    [1536, [[3], [5], [4], [1]]],
    [1280, [[3], [3, 2], [2, 2], [1]]],
    [960, [[3], [3, 2], [2, 2], [1]]],
    [820, [[2, 1], [2, 2, 1], [2, 2], [1]]],
    [480, [[1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1], [1]]],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => (await getRows()).map((group) => group.map((row) => row.count))).toEqual(expected);
    expect((await getRows()).flat().every((row) => row.inside && row.fillsRow)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByTestId('font-scale-xlarge').click();
  for (const locale of ['en', 'ja', 'es', 'zh-TW']) {
    await page.getByTestId(`lang-${locale}`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    expect((await getRows()).flat().every((row) => row.inside && row.fillsRow)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  }
});
