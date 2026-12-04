const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  const cellBox = (key, i) => page.locator(`.ssg-body-row[data-row-key="${key}"] [role=gridcell]`).nth(i).boundingBox();
  // 1) small range
  let a = await cellBox(1, 1), b = await cellBox(3, 3);
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 5 }); await page.mouse.up();
  console.log('1 range', J(await call(page, 'orders_read_selection', {})));
  // 2) Ctrl+A
  await page.keyboard.press('Control+a');
  await sleep(200);
  const all = await call(page, 'orders_read_selection', {});
  console.log('2 ctrl+a', J({ ...all, rows: all.rows?.length, firstRow: all.rows?.[0], lastRow: all.rows?.[all.rows.length - 1] }));
  // 3) shift+click range across unloaded rows: click row 2 then scroll far and shift click
  a = await cellBox(2, 4);
  await page.mouse.click(a.x + 10, a.y + 10);
  await page.evaluate(() => window.__app.grid().scrollToRow(400, { align: 'center' }));
  await sleep(1500);
  b = await cellBox(401, 4);
  await page.keyboard.down('Shift'); await page.mouse.click(b.x + 10, b.y + 10); await page.keyboard.up('Shift');
  await sleep(200);
  const sel = await call(page, 'orders_read_selection', {});
  console.log('3 range 2..401 (rows 100-299 not loaded)', J({ ...sel, rows: sel.rows?.length, first: sel.rows?.[0], last: sel.rows?.[sel.rows.length - 1] }));
  console.log('   loaded blocks', J(await page.evaluate(() => window.__server.readLog.map((r) => r.startIndex))));
  // 4) Column selection via header click
  const h = await page.locator('[role=columnheader]', { hasText: 'Amount' }).first().boundingBox();
  await page.mouse.click(h.x + 30, h.y + h.height / 2);
  await sleep(200);
  const col = await call(page, 'orders_read_selection', {});
  console.log('4 column header click', J({ ...col, rows: col.rows?.length, first: col.rows?.[0] }));
  console.log('   handle selection', J(await page.evaluate(() => window.__app.grid().getSelection())));
  await shot(page, 't7-col');
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
