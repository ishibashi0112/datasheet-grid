const P = require('./pglib.cjs');
(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=200&bar=default' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  const H = (fn, a) => page.evaluate(fn, a);
  await H(() => window.__h.orders.setPage(2));
  await page.waitForTimeout(300);
  // 1. 編集中に「次のページ」を押す
  await P.clickCell(page, 4, 'memo'); // 行 104 = o105
  await page.keyboard.press('Enter');
  await page.keyboard.type('途中');
  await P.clickPager(page, '次のページ');
  await page.waitForTimeout(400);
  const r1 = { info: await P.pageInfo(page), changes: await P.changes(page), active: await H(() => window.__h.orders.getActiveCell()), focus: await H(() => document.activeElement?.className + ' ' + (document.activeElement?.getAttribute('aria-label') || '')) };
  // 2. 編集中(検査に通らない値)に「前のページ」
  await P.clickCell(page, 2, 'qty'); // 行 152 = o153
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('-9');
  await P.clickPager(page, '前のページ');
  await page.waitForTimeout(400);
  const r2 = { info: await P.pageInfo(page), changes: await P.changes(page), editor: await H(() => document.activeElement?.getAttribute('aria-label')), errorShown: await H(() => document.querySelector('.ssg-cell-editor-error')?.textContent) };
  // 3. 編集中に表示件数を変える
  await page.keyboard.press('Escape');
  await P.clickCell(page, 6, 'memo'); // 行 106 = o107? (ページ 3)
  await page.keyboard.press('Enter');
  await page.keyboard.type('件数');
  await page.locator('.ssg-pager select').selectOption('20');
  await page.waitForTimeout(400);
  const r3 = { info: await P.pageInfo(page), changes: await P.changes(page) };
  // 4. 編集中に setPage(ハンドル)
  await P.clickCell(page, 1, 'memo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('ハンドル');
  const before = await H(() => window.__h.orders.getActiveCell());
  await H(() => window.__h.orders.setPage(0));
  await page.waitForTimeout(400);
  const r4 = { before, info: await P.pageInfo(page), changes: await P.changes(page) };
  console.log(JSON.stringify({ r1, r2, r3, r4 }, null, 1));
  await page.screenshot({ path: '../shots/pg-edit-pagechange.png' });
  console.log(msgs);
  await browser.close();
})();
