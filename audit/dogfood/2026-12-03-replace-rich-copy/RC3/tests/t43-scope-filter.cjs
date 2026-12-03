// 絞り込み中に範囲を選んで「選んだ範囲だけ」→ 置換で行が絞り込みから外れる(1 件ずつ / すべて)
const L = require('./lib.cjs');
const how = process.argv[2] ?? 'next';
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  await page.locator('.ssg-bar--top input').click(); await page.keyboard.type('(株)'); await page.waitForTimeout(800);
  await page.locator('[role=row] [data-ssg-col-key="name"]').first().click();
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 3 }, end: { row: 4, col: 3 } }));
  const keysInScope = await page.evaluate(() => [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-row-index="${i}"]`)?.getAttribute('data-row-key')));
  console.log('scope rows', keysInScope);
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)'); await page.waitForTimeout(400);
  await page.getByLabel('選んだ範囲だけ').check();
  await page.waitForTimeout(300);
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  if (how === 'next') {
    for (let i = 0; i < 7; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); console.log(`#${i + 1}`, await page.locator('.ssg-find-bar-count').textContent(), '|', await page.locator('.ssg-find-bar-message').textContent(), '| checked', await page.getByLabel('選んだ範囲だけ').isChecked()); }
  } else {
    console.log(await L.clickReplaceAll(page));
  }
  const d = await L.diffRows(page);
  console.log('changed', d.cells.map((c) => c.id).join(','), 'expected subset of', keysInScope.join(','));
  await L.shot(page, `43-scope-filter-${how}`);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
