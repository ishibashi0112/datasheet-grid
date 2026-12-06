const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  await clickCell(page, 50, 'team');
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業2課'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__grid.scrollToRow(59, { align: 'center' })); await page.waitForTimeout(400);
  for (const rk of [60, 70]) {
    const p = await pt(page, rk, 'team');
    pr('right-click at row', rk, 'hit', await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return el.closest('[data-row-key]').getAttribute('data-row-key') + ' ' + el.className; }, p));
    await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(400);
    pr('  ctx', await page.evaluate(() => window.__ctx.at(-1)), 'state', (await state(page)).sel);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  }
  // 左上の行で右クリック
  await page.evaluate(() => window.__grid.scrollToRow(39, { align: 'start' })); await page.waitForTimeout(400);
  const p = await pt(page, 40, 'team');
  await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(400);
  pr('top row ctx', await page.evaluate(() => window.__ctx.at(-1)));
  const n = await logLen(page);
  await (await page.$('[role=menuitem]:has-text("このセルの変更を取り消す")')).click(); await page.waitForTimeout(400);
  pr('revert at top', (await logSince(page, n)).map((e) => e.ids));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
