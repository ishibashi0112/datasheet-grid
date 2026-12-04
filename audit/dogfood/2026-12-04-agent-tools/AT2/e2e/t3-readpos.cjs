const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  console.log('getRowKey(50), (150), (30000) before scroll', J(await page.evaluate(() => { const g = window.__app.grid(); return [g.getRowKey(50), g.getRowKey(150), g.getRowKey(30000), g.getRowKey(60000), g.getViewRowIndex(150)]; })));
  await page.evaluate(() => window.__app.grid().scrollToRow(30000, { align: 'center' }));
  await sleep(1500);
  console.log('loaded blocks', J(await page.evaluate(() => window.__server.readLog.map((r) => r.startIndex))));
  console.log('getRowKey(30000)', J(await page.evaluate(() => window.__app.grid().getRowKey(30000))));
  const r = await call(page, 'orders_read_rows', { start: 100, count: 3, columns: ['orderNo'] });
  console.log('read_rows start 100', J(r));
  const r2 = await call(page, 'orders_read_rows', { start: 98, count: 4, columns: ['orderNo'] });
  console.log('read_rows start 98 count 4', J(r2));
  // AI: "go to the row at position 100" using the position it believes
  const g = await call(page, 'orders_go_to_row', { rowKey: null, index: 100, column: null });
  console.log('go_to_row index 100', J(g));
  // the grid's own export with rows
  console.log('getExportData rows {start:100,count:2}', J(await page.evaluate(() => { const d = window.__app.grid().getExportData({ rows: { start: 100, count: 2 }, includeRowKeys: true }); return { keys: d.rowKeys, rows: d.rows.map((r) => r[0].text) }; })));
  await shot(page, 't3');
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
