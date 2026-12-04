// 範囲の中の当たりを 1 件ずつ置換し終えた後も Enter を押し続ける(絞り込みなし / 並べ替え / 絞り込み)
const L = require('./lib.cjs');
const mode = process.argv[2] ?? 'none';
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  if (mode === 'sort') await L.sortBy(page, 'メーカー', 'asc');
  if (mode === 'filter') { await page.locator('.ssg-bar--top input').click(); await page.keyboard.type('(株)'); await page.waitForTimeout(800); }
  if (mode === 'colfilter') {
    // メーカーの列フィルター(textSet)で「(株)」を含む
    await L.openMenu(page, 'メーカー');
    await page.getByRole('menuitem', { name: 'フィルター…' }).click(); await page.waitForTimeout(600);
    await page.locator('label', { hasText: '（すべて選択）' }).click();
    for (const l of ['(株)山田製作所', '(株)北斗化成', '(株)ミドリ文具', '(株)いろは食品', '中村電機(株)', '田中工業(株)', '鈴木紙工(株)']) await page.locator('label', { hasText: l }).first().click();
    await page.getByRole('button', { name: '閉じる' }).last().click(); await page.waitForTimeout(300);
  }
  await page.locator('[role=row] [data-ssg-col-key="name"]').first().click();
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 3 }, end: { row: 4, col: 3 } }));
  const keysInScope = await page.evaluate(() => [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-row-index="${i}"]`)?.getAttribute('data-row-key')));
  await page.keyboard.press('Control+h');
  await page.getByLabel('選んだ範囲だけ').check();
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click();
  await page.keyboard.type('(株)'); await page.waitForTimeout(400);
  console.log(mode, 'scope rows', keysInScope.join(','), 'count', await page.locator('.ssg-find-bar-count').textContent(), 'view', await page.evaluate(() => document.querySelector('.ssg-bar--top')?.textContent.match(/行 \d+/)?.[0]));
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  const log = [];
  for (let i = 0; i < 7; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); log.push(`#${i + 1} ${await page.locator('.ssg-find-bar-count').textContent()} [${await page.locator('.ssg-find-bar-message').textContent()}] scope=${await page.getByLabel('選んだ範囲だけ').isChecked()}`); }
  console.log(log.join('\n'));
  const d = await L.diffRows(page);
  const outside = d.cells.filter((c) => !keysInScope.includes(String(c.id))).map((c) => c.id);
  console.log('changed', d.cells.map((c) => c.id).join(','), '| outside scope:', outside.join(',') || 'none');
  await L.shot(page, `44-scope-exhaust-${mode}`);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
