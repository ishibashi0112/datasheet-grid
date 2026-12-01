const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const q = process.env.Q ?? '?auto=0&fail=0&latency=300,300&group=0';
(async () => {
  const { browser, page, logs } = await open(BASE + q);
  const out = (...a) => console.log(...a);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const changes = () => ev(() => { const c = window.__c2.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.slice(0, 5).map(r => ({ k: r.rowKey, cols: r.columnKeys })) }; });
  // ほかの人が行を足す
  const newId = await ev(() => window.__c2.server.insertRow(0).id);
  await page.waitForTimeout(300);
  out('inserted', newId);
  // 末尾にあるので末尾へ
  await ev(() => window.__c2.grid().scrollToBottom());
  await page.waitForTimeout(400);
  const c = await cell(page, newId, 'countQty');
  out('visible', await c.count());
  await c.click();
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out('after edit on externally inserted row', JSON.stringify(await changes()));
  out(await checkMarks(page, 'inserted row'));
  out('cell classes', await c.getAttribute('class'));
  // アプリが足した行(setRows で末尾に)も同じか
  await ev(() => window.__c2.setRows((prev) => [...prev, { ...prev[0], id: 'APP-NEW-1', sku: 'NEW1', name: 'アプリで足した行', countQty: null }]));
  await page.waitForTimeout(300);
  await ev(() => window.__c2.grid().scrollToBottom());
  await page.waitForTimeout(300);
  const c2 = await cell(page, 'APP-NEW-1', 'countQty');
  await c2.click();
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out('after edit on app-added row', JSON.stringify(await changes()));
  // applyRows で足した行
  await ev(() => window.__c2.grid().applyRows((prev) => [...prev, { ...prev[0], id: 'APP-NEW-2', sku: 'NEW2', name: 'applyRowsで足した行', countQty: null }]));
  await page.waitForTimeout(300);
  await ev(() => window.__c2.grid().scrollToBottom());
  await page.waitForTimeout(300);
  const c3 = await cell(page, 'APP-NEW-2', 'countQty');
  await c3.click();
  await page.keyboard.type('8');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out('after edit on applyRows-added row', JSON.stringify(await changes()));
  await page.screenshot({ path: SHOTS + 'insert-bottom.png' });
  out('logs', logs.join('\n'));
  await browser.close();
})();
