// 保存を送っている間にすべて置換(送った後に同じセルが変わる)
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const c = page.locator('[data-row-key="2"] [data-ssg-col-key="maker"]').first();
  await c.dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.type('ABC(株)'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.__failNext = false; });
  await page.locator('[data-testid=save]').click();
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="4"] [data-ssg-col-key="name"]');
  const r = await L.clickReplaceAll(page);
  await page.waitForFunction(() => /保存しました/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const res = await page.evaluate(() => { const ch = window.__rc3.handle().getChanges(); const r2 = ch.rows.find((r) => r.rowKey === 2); return { replace: null, sent: window.__serverLog.at(-1).payload.map((p) => `${p.id}:${p.row.maker}`), server2: window.__serverRows.get(2).maker, grid2: window.__rc3.rows()[1].maker, unsaved2: r2 ? { cols: r2.columnKeys, original: r2.original.maker } : null, count: [ch.rowCount, ch.cellCount] }; });
  console.log(r.msg, JSON.stringify(res));
  await browser.close();
})();
