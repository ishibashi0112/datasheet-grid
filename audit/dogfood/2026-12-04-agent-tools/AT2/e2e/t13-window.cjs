// How long after set_view do read tools return stale data? (server latency 300ms)
const { open, call, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  const t0 = Date.now();
  const sv = await call(page, 'orders_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['new'], to: null }, { column: 'amount', op: '<', value: '20000', values: null, to: null }], sort: null, search: null, hide: [], show: [] });
  console.log(`set_view returned after ${Date.now() - t0}ms`, J(sv.rowCounts));
  let last = '';
  while (Date.now() - t0 < 2500) {
    const r = await call(page, 'orders_read_rows', { start: 0, count: 3, columns: ['status', 'amount'] });
    const sig = J({ c: r.rowCounts.shown, rows: r.rows.map((x) => [x.key, ...x.cells]) });
    if (sig !== last) { console.log(`+${Date.now() - t0}ms`, sig); last = sig; }
    await sleep(50);
  }
  await browser.close();
})();
