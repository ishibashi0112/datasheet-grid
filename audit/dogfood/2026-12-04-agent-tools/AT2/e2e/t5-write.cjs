const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  const peek = (id) => page.evaluate((id) => window.__server.peek(id), id);
  const read = (start, count, columns = null) => call(page, 'orders_read_rows', { start, count, columns });
  // --- rules
  let r = await call(page, 'orders_set_cells', { edits: [
    { rowKey: 1, column: 'rep', value: '佐藤 花子' },
    { rowKey: 3, column: 'rep', value: 'r02' },
    { rowKey: 4, column: 'status', value: 'Processing' },
    { rowKey: 6, column: 'amount', value: '１,２００' },
    { rowKey: 7, column: 'amount', value: '20000000' },
    { rowKey: 8, column: 'amount', value: '12,000円' },
    { rowKey: 9, column: 'amount', value: -5 },
    { rowKey: 2, column: 'memo', value: 'x' },
    { rowKey: 10, column: 'orderNo', value: 'SO-X' },
    { rowKey: 10, column: 'cost', value: 1 },
    { rowKey: 11, column: 'status', value: 'Lost' },
    { rowKey: 12, column: 'memo', value: null },
    { rowKey: 99999, column: 'memo', value: 'nope' },
  ] });
  console.log('A rules', J(r));
  await sleep(800);
  console.log('   server', J([1, 3, 4, 6, 9, 12].map(String)), J(await Promise.all([1, 3, 4, 6, 9, 12].map(peek)).then((rows) => rows.map((o) => [o.id, o.rep, o.status, o.amount, o.memo]))));
  console.log('   updateRows calls', J(await page.evaluate(() => window.__updates.map((u) => u.map((x) => ({ key: x.rowKey, changes: x.changes }))))));
  // --- Ctrl+Z after set_cells (SSRM)
  r = await call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'AI wrote this' }] });
  console.log('B write memo row1', J(r));
  await sleep(800);
  // click a cell then Ctrl+Z
  const cell = await page.locator('.ssg-body-row[data-row-key="1"] [role=gridcell]').nth(2).boundingBox();
  await page.mouse.click(cell.x + 20, cell.y + 10);
  await page.keyboard.press('Control+z');
  await sleep(800);
  console.log('   after Ctrl+Z: grid read', J((await read(0, 1, ['memo'])).rows), 'server', J((await peek(1)).memo));
  await shot(page, 't5-after-undo');
  // --- write failure
  await page.evaluate(() => { window.__server.writeFail = 'always'; });
  r = await call(page, 'orders_set_cells', { edits: [{ rowKey: 3, column: 'memo', value: 'will fail' }] });
  console.log('C write that will fail ->', J(r));
  console.log('   read right after', J((await read(2, 1, ['memo'])).rows));
  await sleep(900);
  console.log('   read after server failed', J((await read(2, 1, ['memo'])).rows), 'server', J((await peek(3)).memo));
  console.log('   error bar text:', await page.locator('.ssg-root').evaluate((el) => (el.innerText.match(/(Couldn.t save|failed|Failed)[^\n]*/) || [''])[0]));
  await shot(page, 't5-write-failed');
  // --- in-flight + next write
  await page.evaluate(() => { window.__server.writeFail = 'never'; window.__server.writeDelayMs = 2000; window.__updates.length = 0; window.__server.writeLog.length = 0; });
  const r1 = await call(page, 'orders_set_cells', { edits: [{ rowKey: 4, column: 'amount', value: 1000 }] });
  const r2 = await call(page, 'orders_set_cells', { edits: [{ rowKey: 4, column: 'amount', value: 2000 }, { rowKey: 6, column: 'memo', value: 'second' }] });
  console.log('D in-flight writes', J(r1), J(r2));
  await sleep(4500);
  console.log('   updateRows', J(await page.evaluate(() => window.__updates.map((u) => u.map((x) => ({ key: x.rowKey, changes: x.changes.map((c) => [c.columnKey, c.previousValue, c.newValue]) }))))));
  console.log('   server row4', J(await peek(4)), 'row6', J((await peek(6)).memo));
  console.log('   grid row4', J((await read(3, 1, ['amount'])).rows));
  // --- maxCells
  const many = Array.from({ length: 501 }, (_, i) => ({ rowKey: (i % 90) + 1, column: 'memo', value: 'm' + i }));
  r = await call(page, 'orders_set_cells', { edits: many });
  console.log('E 501 edits', J(r).slice(0, 300));
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
