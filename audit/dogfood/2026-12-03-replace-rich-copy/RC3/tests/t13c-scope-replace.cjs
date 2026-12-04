const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const a = await page.locator('[data-row-key="2"] [data-ssg-col-key="maker"]').first().boundingBox();
  const b = await page.locator('[data-row-key="10"] [data-ssg-col-key="spec"]').first().boundingBox();
  await page.mouse.move(a.x + 20, a.y + 10); await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + 10, { steps: 8 }); await page.mouse.up();
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click();
  await page.keyboard.type('(株)'); await page.waitForTimeout(500);
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  // 置換を 2 回(1 件ずつ)
  for (let i = 0; i < 2; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(200); console.log('Enter in replace field:', await page.locator('.ssg-find-bar-count').textContent(), '|', await page.locator('.ssg-find-bar-message').textContent()); }
  console.log(await L.clickReplaceAll(page));
  const d = await L.diffRows(page);
  console.log('changed', d.n, d.cells.map((c) => `${c.id}.${c.k}`).join(','));
  const ch = await page.evaluate(() => window.__rc3.handle().getChanges());
  console.log('getChanges', ch.rowCount, ch.cellCount);
  // 元に戻す 1 回で何が戻るか(すべて置換だけ? 置換 2 回も?)
  await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('after 1 undo changed', (await L.diffRows(page)).n);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('after 2 undo changed', (await L.diffRows(page)).n);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('after 3 undo changed', (await L.diffRows(page)).n, 'getChanges', (await page.evaluate(() => window.__rc3.handle().getChanges().cellCount)));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
