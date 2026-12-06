const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  // チーム 第二(40..79)を直す
  await clickCell(page, 50, 'team');
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業2課'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  pr('changes', await page.evaluate(() => { const c = window.__grid.getChanges(); return [c.rowCount, c.cellCount]; }));
  // 結合の真ん中を右クリック
  await page.evaluate(() => window.__grid.scrollToRow(59, { align: 'center' })); await page.waitForTimeout(400);
  const p2 = await pt(page, 60, 'team');
  await page.mouse.click(p2.x, p2.y, { button: 'right' }); await page.waitForTimeout(400);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((e) => e.textContent.trim()));
  pr('context menu items', items);
  await shot(page, 't18-context');
  const n = await logLen(page);
  const cell = await page.$('[role=menuitem]:has-text("このセルの変更を取り消す")');
  if (cell) { await cell.click(); await page.waitForTimeout(400); }
  const l = await logSince(page, n);
  pr('revert cell', l.map((e) => ({ n: e.n, first: e.ids[0], last: e.ids.at(-1) })), await page.evaluate(() => { const c = window.__grid.getChanges(); return [c.rowCount, c.cellCount]; }));
  await page.evaluate(() => window.__grid.scrollToRow(39, { align: 'start' })); await page.waitForTimeout(300);
  await shot(page, 't18-after-revert');
  // ツールチップ(変更前の値)
  const p3 = await pt(page, 40, 'team', 0.3, 0.1);
  await page.mouse.move(p3.x, p3.y); await page.waitForTimeout(800);
  pr('tooltip', await page.evaluate(() => [...document.querySelectorAll('[role=tooltip]')].map((t) => t.textContent)));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
