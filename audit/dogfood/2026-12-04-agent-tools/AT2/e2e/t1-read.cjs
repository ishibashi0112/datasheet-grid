// SSRM + read tools: AI-style script
const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(1000);
  const out = {};
  out.r0 = await call(page, 'orders_read_rows', { start: 0, count: 5, columns: null });
  console.log('read 0..5', J(out.r0));
  out.rMax = await call(page, 'orders_read_rows', { start: 0, count: 200, columns: ['orderNo', 'amount'] });
  console.log('read count 200 -> rows', out.rMax.rows?.length, 'more', out.rMax.more, J({ ...out.rMax, rows: undefined }));
  // a range that is not loaded yet
  out.rFar = await call(page, 'orders_read_rows', { start: 30000, count: 10, columns: null });
  console.log('read 30000..', J(out.rFar));
  await sleep(1500);
  out.rFar2 = await call(page, 'orders_read_rows', { start: 30000, count: 10, columns: null });
  console.log('read 30000.. again after 1.5s', J(out.rFar2));
  // AI: go there, then read again
  out.go = await call(page, 'orders_go_to_row', { rowKey: null, index: 30000, column: null });
  console.log('go_to_row index 30000', J(out.go));
  out.rFar3 = await call(page, 'orders_read_rows', { start: 30000, count: 5, columns: null });
  console.log('read 30000 immediately after go', J(out.rFar3));
  await sleep(1200);
  out.rFar4 = await call(page, 'orders_read_rows', { start: 30000, count: 5, columns: null });
  console.log('read 30000 1.2s after go', J(out.rFar4));
  // partially loaded
  out.rEdge = await call(page, 'orders_read_rows', { start: 95, count: 10, columns: ['orderNo'] });
  console.log('read 95..105', J(out.rEdge));
  // unknown / hidden columns
  out.rBadCol = await call(page, 'orders_read_rows', { start: 0, count: 2, columns: ['nope', 'amount'] });
  console.log('read bad col', J(out.rBadCol));
  out.rNeg = await call(page, 'orders_read_rows', { start: -5, count: 2, columns: null });
  console.log('read negative', J(out.rNeg));
  out.rPast = await call(page, 'orders_read_rows', { start: 49999, count: 10, columns: null });
  console.log('read past end', J(out.rPast));
  // set_view then counts
  out.sv = await call(page, 'orders_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['shipped'], to: null }, { column: 'amount', op: '>=', value: '900000', to: null, values: null }], sort: [{ column: 'amount', direction: 'desc' }], search: null, hide: [], show: [] });
  console.log('set_view', J(out.sv));
  out.gv1 = await call(page, 'orders_get_view', {});
  console.log('get_view right after', J({ view: out.gv1.view, rowCounts: out.gv1.rowCounts }));
  out.rAfter = await call(page, 'orders_read_rows', { start: 0, count: 5, columns: ['orderNo', 'amount', 'status'] });
  console.log('read right after set_view', J(out.rAfter));
  await sleep(1500);
  out.gv2 = await call(page, 'orders_get_view', {});
  console.log('get_view 1.5s later', J({ rowCounts: out.gv2.rowCounts }));
  out.rAfter2 = await call(page, 'orders_read_rows', { start: 0, count: 5, columns: ['orderNo', 'amount', 'status'] });
  console.log('read 1.5s later', J(out.rAfter2));
  console.log('server reads', J(await page.evaluate(() => window.__server.readLog.slice(-4).map((r) => ({ s: r.startIndex, e: r.endIndex, q: r.query })))));
  console.log(await shot(page, 't1-after'));
  require('fs').writeFileSync(__dirname + '/../out-t1.json', JSON.stringify(out, null, 2));
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
