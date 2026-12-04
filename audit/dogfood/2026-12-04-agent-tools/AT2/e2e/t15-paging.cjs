// AI: "What is the total amount of new orders under 20,000 yen?" -> filter, then page through read_rows
const { open, call, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; });
  await sleep(800);
  await call(page, 'orders_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['new'], to: null }, { column: 'amount', op: '<', value: '20000', values: null, to: null }], sort: null, search: null, hide: [], show: [] });
  await sleep(2000); // give the server time
  const gv = await call(page, 'orders_get_view', {});
  console.log('get_view counts', J(gv.rowCounts));
  let start = 0, sum = 0, seen = 0;
  for (let i = 0; i < 8; i++) {
    const r = await call(page, 'orders_read_rows', { start, count: 50, columns: ['amount'] });
    console.log(`read start ${start}: rows ${r.rows.length}, more ${r.more}, first ${r.rows[0]?.key}`);
    for (const row of r.rows) { sum += Number(row.cells[0]); seen += 1; }
    if (!r.more || r.rows.length === 0) break;
    start += r.rows.length;
  }
  console.log('AI sum over', seen, 'rows =', sum);
  const truth = await page.evaluate(async () => { let s = 0, n = 0; for (let id = 1; id <= 50000; id++) { const o = window.__server.peek(id); if (o.status === 'new' && o.amount < 20000) { s += o.amount; n++; } } return { s, n }; });
  console.log('truth', J(truth));
  console.log('go_to_row index 120 (unloaded in filtered view)', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 120, column: null })));
  console.log('go_to_row index 249 (last)', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 249, column: null })));
  await sleep(1500);
  console.log('read 240 after go_to_row', J(await call(page, 'orders_read_rows', { start: 240, count: 5, columns: ['amount'] })));
  console.log('loaded', J(await page.evaluate(() => window.__server.readLog.map((r) => r.startIndex))));
  await browser.close();
})();
