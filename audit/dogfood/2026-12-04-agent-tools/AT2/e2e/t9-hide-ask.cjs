const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
const names = (page) => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name));
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  const v0 = await page.evaluate(() => window.__agentToolsVersions.length);
  const hv = await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: null, search: null, hide: ['memo'], show: [] });
  console.log('set_view hide memo', J(hv));
  await sleep(300);
  console.log('  tools re-created', (await page.evaluate(() => window.__agentToolsVersions.length)) - v0, 'tools', J(await names(page)));
  const gv = await call(page, 'orders_get_view', {});
  console.log('  get_view hidden', J(gv.view), 'editable', J(gv.editableColumns));
  console.log('  read_rows columns', J((await call(page, 'orders_read_rows', { start: 0, count: 1, columns: null })).columns));
  console.log('  read hidden col explicitly', J(await call(page, 'orders_read_rows', { start: 0, count: 1, columns: ['memo'] })));
  {
    const ph = call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'hidden write' }] });
    const shown = await page.waitForSelector('[data-testid=confirm-ok]', { timeout: 2000 }).then(() => true).catch(() => false);
    if (shown) { console.log('  (confirm shown for hidden column:', await page.textContent('[data-testid=confirm-summary]'), ')'); await page.click('[data-testid=confirm-ok]'); }
    console.log('  set_cells on hidden column', J(await ph));
    await sleep(700);
    console.log('  server row1 memo', J((await page.evaluate(() => window.__server.peek(1))).memo));
  }
  const sv2 = await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: null, search: null, hide: [], show: ['memo'] });
  console.log('show memo', J(sv2));
  // invalid amount on an editable row (row 1 = new)
  const p = call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'amount', value: '20000000' }, { rowKey: 1, column: 'memo', value: 'from AI' }, { rowKey: 3, column: 'status', value: 'shipped' }] });
  await page.waitForSelector('[data-testid=confirm-summary]');
  console.log('confirm summary:', await page.textContent('[data-testid=confirm-summary]'));
  await shot(page, 't9-confirm');
  await page.click('[data-testid=confirm-cancel]');
  console.log('cancelled ->', J(await p));
  console.log('  server row1', J(await page.evaluate(() => window.__server.peek(1))), 'updates', await page.evaluate(() => window.__updates.length));
  // Esc closes the Mantine modal too
  const p2 = call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'amount', value: '20000000' }] });
  await page.waitForSelector('[data-testid=confirm-summary]');
  await page.keyboard.press('Escape');
  console.log('Esc ->', J(await p2));
  const p3 = call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'amount', value: '20000000' }, { rowKey: 1, column: 'memo', value: 'from AI' }] });
  await page.waitForSelector('[data-testid=confirm-ok]');
  await page.click('[data-testid=confirm-ok]');
  console.log('approved ->', J(await p3));
  // GridAskBar on the same page
  await page.fill('.ssg-ask-input', 'Shipped orders, largest first');
  await page.keyboard.press('Enter');
  await sleep(2000);
  console.log('ask chips:', J(await page.locator('.ssg-ask-chip').allTextContents()), 'note:', J(await page.locator('.ssg-ask-note').allTextContents()));
  const gv2 = await call(page, 'orders_get_view', {});
  console.log('get_view after ask', J(gv2.view), J(gv2.rowCounts));
  await shot(page, 't9-ask');
  // AI changes view after the ask bar applied -> ask bar should notice
  await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: [{ column: 'orderNo', direction: 'asc' }], search: null, hide: [], show: [] });
  await sleep(1500);
  console.log('ask bar after agent changed view:', J(await page.locator('.ssg-ask').innerText()));
  await shot(page, 't9-ask-after-agent');
  const req = await page.evaluate(() => window.__askRequests[0]);
  require('fs').writeFileSync(__dirname + '/../out-ask-request.json', JSON.stringify(req, null, 2));
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
