import { expect, test } from '@playwright/test';

test('shows the origin, goal and benefit in a training guide', async ({ page }) => {
  await page.goto('/');
  await page.locator('#launch-schulte').click();
  const guide = page.getByTestId('module-guide-card');
  for (const name of ['訓練緣起', '練習目的', '可期待的好處']) {
    await expect(guide.getByRole('heading', { name })).toBeVisible();
  }
});

for (const id of ['change-detection', 'go-no-go', 'task-switch']) {
  test(`${id} supports demo, pause, and abandoning without saving`, async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await page.locator(`#launch-${id}`).click();
    await page.getByTestId('btn-auto-demo').click();
    await expect(page.getByTestId('auto-demo-banner')).toBeVisible();
    await page.clock.runFor(4200);
    await expect(page.getByTestId('auto-demo-caption')).toHaveText('展示完成，現在可以開始練習。');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '開始訓練', exact: true }).click();
    await page.clock.runFor(700);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('btn-pause-toggle')).toBeVisible();
    await page.getByTestId('btn-abandon-session').click();
    await expect(page.getByTestId('module-history-card')).toBeVisible();
    await expect(page.getByTestId('module-history-card').locator('tbody tr')).toHaveCount(0);
  });
}

test('full-text reading records understanding and excludes quiz time', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('#launch-rsvp').click();
  await page.getByLabel('閱讀呈現方式').selectOption('full');
  await expect(page.locator('#rsvp-wpm')).toHaveCount(0);
  await page.getByRole('button', { name: /開始.*讀/ }).click();
  await page.clock.runFor(2500);
  await page.getByRole('button', { name: '讀完了' }).click();
  const submit = page.getByRole('button', { name: '送出測驗答案' });
  await expect(submit).toBeVisible();
  await page.clock.runFor(5000);
  const questions = await page.getByRole('group').all();
  expect(questions).toHaveLength(3);
  for (const question of questions) await question.getByRole('button').first().click();
  await submit.click();
  await expect(page.getByTestId('module-history-card').locator('tbody tr')).toHaveCount(1);
  const saved = await page.evaluate(async () => {
    const dbs = await indexedDB.databases();
    const name = dbs.find((db) => db.name?.toLowerCase().includes('cognitive'))?.name;
    if (!name) throw new Error('Missing IndexedDB database');
    return new Promise<{ primaryMetricName: string; durationMs: number; metadata: Record<string, unknown> }>((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const sessions = db.transaction('sessions', 'readonly').objectStore('sessions').getAll();
        sessions.onerror = () => { db.close(); reject(sessions.error); };
        sessions.onsuccess = () => { db.close(); resolve(sessions.result[0]); };
      };
    });
  });
  expect(saved.primaryMetricName).toBe('comprehensionAccuracy');
  expect(saved.metadata.presentation).toBe('full');
  expect(saved.metadata.playbackWpm).toBeNull();
  expect(Number(saved.metadata.readingDurationMs)).toBeLessThan(saved.durationMs - 4000);
});

test('Go / No-Go stores a completed session with omissions separated from false alarms', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.locator('#launch-go-no-go').click();
  await page.getByRole('button', { name: '開始訓練', exact: true }).click();
  // Withholding on every trial gets only the eight No-Go trials right.
  for (let trial = 1; trial <= 32; trial += 1) {
    await expect(page.getByText(`試次 ${trial} / 32`)).toBeVisible();
    await page.clock.runFor(600);
    await expect(page.getByRole('button', { name: '按', exact: true })).toBeVisible();
    await page.clock.runFor(1000);
    await expect(page.getByText(/^(正確|答錯或逾時)$/)).toBeVisible();
    await page.clock.runFor(600);
  }
  await expect(page.getByTestId('module-history-card').locator('tbody tr')).toHaveCount(1);
  await expect(page.getByTestId('module-history-card').locator('tbody tr').first()).toContainText('25%');
  await expect(page.getByText('漏答', { exact: true }).locator('..')).toContainText('24');
  await expect(page.getByText('誤按', { exact: true }).locator('..')).toContainText('0');
});

test('Change Detection doubles the stimulus tiles and fits at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.clock.install({ time: new Date('2026-12-07T12:00:00Z') });
  await page.goto('/');
  await page.locator('#launch-change-detection').click();
  await page.clock.pauseAt(new Date('2026-12-07T12:00:30Z'));
  await page.getByRole('button', { name: '開始訓練', exact: true }).click();

  const board = page.getByTestId('change-detection-board');
  await expect(board.locator('span')).toHaveCount(4);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    const tile = (await board.locator('span').first().boundingBox())!;
    expect(tile.width).toBeCloseTo(96);
    expect(tile.height).toBeCloseTo(96);
    const position = (await board.boundingBox())!;
    expect(position.x).toBeGreaterThanOrEqual(0);
    expect(position.x + position.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('RSVP imports a reading bank idempotently and quizzes on the imported passage after reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('#launch-rsvp').click();
  await page.getByText('擴充閱讀題庫', { exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下載 JSON 範本' }).click();
  expect((await download).suggestedFilename()).toBe('visiocortex-rsvp-template.json');

  const passage = {
    id: 'test-museum',
    language: 'zh-TW',
    title: '測試文章：博物館',
    text: '週五，阿花搭公車到博物館看海報。',
    questions: ['阿花去了哪裡？', '她怎麼去的？', '那天是星期幾？'].map((prompt, correctIndex) => ({
      prompt, options: ['博物館', '公車', '週五', '海報'], correctIndex,
    })),
  };
  const importFile = (contents: unknown) => page.getByLabel('匯入 JSON 題庫').evaluate((input, json) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([json], 'reading-bank.json', { type: 'application/json' }));
    (input as HTMLInputElement).files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(contents));
  await importFile({ version: 1, passages: [passage] });
  await expect(page.getByText('已新增 1 篇文章。')).toBeVisible();
  await expect(page.getByLabel('選擇閱讀文章')).toHaveValue(passage.id);
  await importFile({ version: 1, passages: [passage] });
  await expect(page.getByText('這些文章已在題庫中。')).toBeVisible();
  await importFile({ version: 1, passages: [{ ...passage, text: '內容已變更。' }] });
  await expect(page.getByRole('alert')).toContainText(passage.id);

  await page.reload();
  await page.locator('#launch-rsvp').click();
  await page.getByLabel('選擇閱讀文章').selectOption(passage.id);
  await page.getByLabel('閱讀呈現方式').selectOption('full');
  await page.getByRole('button', { name: '開始閱讀' }).click();
  await expect(page.getByText(passage.text, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '讀完了' }).click();
  await page.getByRole('group', { name: passage.questions[0]!.prompt, exact: false }).getByRole('button', { name: '博物館' }).click();
  await page.getByRole('group', { name: passage.questions[1]!.prompt, exact: false }).getByRole('button', { name: '公車' }).click();
  await page.getByRole('group', { name: passage.questions[2]!.prompt, exact: false }).getByRole('button', { name: '週五' }).click();
  await page.getByRole('button', { name: '送出測驗答案' }).click();
  const record = page.getByTestId('module-history-card').locator('tbody tr').first();
  await expect(record).toContainText(passage.id);
  await expect(record).toContainText('100%');
});
