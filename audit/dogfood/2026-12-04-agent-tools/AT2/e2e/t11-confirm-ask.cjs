const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
async function withModal(page, input, action) {
  const p = call(page, 'orders_set_cells', input);
  await page.locator('[data-testid=confirm-summary]').waitFor({ state: 'visible', timeout: 5000 });
  await sleep(300); // modal transition
  const summary = await page.textContent('[data-testid=confirm-summary]');
  const button = await page.textContent('[data-testid=confirm-ok]');
  if (action === 'ok') await page.click('[data-testid=confirm-ok]');
  else if (action === 'cancel') await page.click('[data-testid=confirm-cancel]');
  else await page.keyboard.press('Escape');
  const result = await p;
  await page.locator('[data-testid=confirm-summary]').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  await sleep(300);
  return { summary, button, result };
}
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  let r = await withModal(page, { edits: [{ rowKey: 1, column: 'amount', value: '20000000' }, { rowKey: 1, column: 'memo', value: 'from AI' }, { rowKey: 3, column: 'status', value: 'shipped' }] }, 'cancel');
  console.log('cancel:', J(r));
  await shot(page, 't11-after-cancel');
  r = await withModal(page, { edits: [{ rowKey: 1, column: 'amount', value: '20000000' }] }, 'esc');
  console.log('esc:', J(r));
  r = await withModal(page, { edits: [{ rowKey: 1, column: 'amount', value: '20000000' }, { rowKey: 1, column: 'memo', value: 'from AI' }, { rowKey: 4, column: 'rep', value: 'Emily Clark' }] }, 'ok');
  console.log('ok:', J(r));
  r = await withModal(page, { edits: [{ rowKey: 2, column: 'memo', value: 'shipped row' }, { rowKey: 7, column: 'memo', value: 'shipped row' }] }, 'ok');
  console.log('only read-only cells, confirm still asked?:', J(r));
  await sleep(800);
  console.log('server row1', J(await page.evaluate(() => window.__server.peek(1))), 'row4 rep', J((await page.evaluate(() => window.__server.peek(4))).rep));
  // ask bar
  await page.fill('.ssg-ask-input', 'Shipped orders, largest first');
  await page.keyboard.press('Enter');
  await sleep(2000);
  console.log('ask chips:', J(await page.locator('.ssg-ask-chip').allTextContents()), 'note:', J(await page.locator('.ssg-ask-note').allTextContents()));
  const gv2 = await call(page, 'orders_get_view', {});
  console.log('get_view after ask', J(gv2.view), J(gv2.rowCounts));
  await shot(page, 't11-ask');
  await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: [{ column: 'orderNo', direction: 'asc' }], search: null, hide: [], show: [] });
  await sleep(1600);
  console.log('ask bar after agent changed view:', J(await page.locator('.ssg-ask').innerText()));
  await shot(page, 't11-ask-after-agent');
  require('fs').writeFileSync(__dirname + '/../out-ask-request.json', JSON.stringify(await page.evaluate(() => window.__askRequests[0]), null, 2));
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
