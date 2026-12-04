const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?features=noexport&confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  console.log('tools', J(await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name))));
  console.log('get_view', J((await call(page, 'orders_get_view', {})).rowCounts));
  console.log('read_rows', J(await call(page, 'orders_read_rows', { start: 0, count: 3, columns: null })));
  // select a range with the mouse, then read_selection
  const a = await page.locator('.ssg-body-row[data-row-key="1"] [role=gridcell]').nth(1).boundingBox();
  const b = await page.locator('.ssg-body-row[data-row-key="3"] [role=gridcell]').nth(3).boundingBox();
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 5 }); await page.mouse.up();
  await sleep(200);
  console.log('read_selection', J(await call(page, 'orders_read_selection', {})));
  console.log('set_cells', J(await call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'ok?' }] })));
  console.log('go_to_row', J(await call(page, 'orders_go_to_row', { rowKey: 4, index: null, column: null })));
  await shot(page, 't6-noexport');
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
