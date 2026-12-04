// Production build: main flows
const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
const names = (page) => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name));
(async () => {
  {
    const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
    await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
    await sleep(800);
    console.log('[prod] tools', J(await names(page)));
    console.log('[prod] read', J(await call(page, 'orders_read_rows', { start: 0, count: 2, columns: ['orderNo', 'rep', 'status'] })));
    // stale flow
    const sv = await call(page, 'orders_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['new'], to: null }, { column: 'amount', op: '<', value: '20000', values: null, to: null }], sort: null, search: null, hide: [], show: [] });
    const rr = await call(page, 'orders_read_rows', { start: 0, count: 3, columns: ['status', 'amount'] });
    const sc = await call(page, 'orders_set_cells', { edits: rr.rows.map((r) => ({ rowKey: r.key, column: 'memo', value: 'check price' })) });
    console.log('[prod] set_view', J(sv.rowCounts), 'read', J(rr.rows), 'set_cells', J(sc));
    await sleep(1500);
    console.log('[prod] server writes', J(await page.evaluate(() => window.__server.writeLog.map((w) => w.rows.map((r) => [r.id, r.status, r.amount, r.memo])))));
    console.log('[prod] counts later', J((await call(page, 'orders_get_view', {})).rowCounts));
    // go_to_row on an unloaded index
    await call(page, 'orders_set_view', { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [] });
    await sleep(1500);
    console.log('[prod] go_to_row index 150', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 150, column: null })));
    // write failure
    await page.evaluate(() => { window.__server.writeFail = 'always'; });
    console.log('[prod] failing write', J(await call(page, 'orders_set_cells', { edits: [{ rowKey: 3, column: 'memo', value: 'x' }] })));
    await sleep(800);
    // panel unmount
    await page.click('[data-testid=toggle-panel]'); await sleep(300);
    console.log('[prod] panel closed tools', J(await names(page)));
    await page.click('[data-testid=toggle-panel]'); await page.waitForSelector('.ssg-root'); await sleep(600);
    console.log('[prod] reopened tools', (await names(page)).length);
    await shot(page, 'p1-prod');
    console.log('[prod] console:', J(logs));
    await browser.close();
  }
  {
    const { browser, page, logs } = await open('http://localhost:5682/?features=noexport&confirm=0');
    await page.evaluate(() => { window.__server.readFail = 'never'; });
    await sleep(800);
    console.log('[prod noexport] read', J(await call(page, 'orders_read_rows', { start: 0, count: 2, columns: null })));
    console.log('[prod noexport] console:', J(logs));
    await browser.close();
  }
})();
