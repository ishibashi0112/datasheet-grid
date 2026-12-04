// AI flow: set_view -> read_rows -> set_cells (as in the guide's demo), on SSRM
const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  // "Add a note 'check price' to new orders under 20,000 yen"
  const gv = await call(page, 'orders_get_view', {});
  console.log('1 get_view counts', J(gv.rowCounts));
  const sv = await call(page, 'orders_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['new'], to: null }, { column: 'amount', op: '<', value: '20000', values: null, to: null }], sort: null, search: null, hide: [], show: [] });
  console.log('2 set_view', J(sv));
  const rr = await call(page, 'orders_read_rows', { start: 0, count: 5, columns: ['orderNo', 'amount', 'status'] });
  console.log('3 read_rows', J(rr));
  const edits = rr.rows.map((r) => ({ rowKey: r.key, column: 'memo', value: 'check price' }));
  // set_cells triggers our confirm modal; approve it like a user would
  const p = call(page, 'orders_set_cells', { edits });
  await page.waitForSelector('[data-testid=confirm-summary]', { timeout: 5000 });
  console.log('   confirm summary:', await page.textContent('[data-testid=confirm-summary]'));
  await shot(page, 't4-confirm');
  await page.click('[data-testid=confirm-ok]');
  const sc = await p;
  console.log('4 set_cells', J(sc));
  await sleep(1500);
  const writes = await page.evaluate(() => window.__server.writeLog.map((w) => ({ failed: w.failed, rows: w.rows.map((r) => ({ id: r.id, status: r.status, amount: r.amount, memo: r.memo })) })));
  console.log('server writes', J(writes));
  console.log('updates calls', await page.evaluate(() => window.__updates.length));
  const gv2 = await call(page, 'orders_get_view', {});
  console.log('5 get_view counts later', J(gv2.rowCounts));
  const rr2 = await call(page, 'orders_read_rows', { start: 0, count: 5, columns: ['orderNo', 'amount', 'status', 'memo'] });
  console.log('6 read_rows later', J(rr2));
  await shot(page, 't4-end');
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
