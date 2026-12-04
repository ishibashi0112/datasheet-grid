const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  console.log('hide', J(await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: null, search: null, hide: ['memo'], show: [] })));
  console.log('show', J(await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: null, search: null, hide: [], show: ['memo'] })));
  const p = call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'from AI' }] });
  const res = await Promise.race([p.then((r) => ({ returned: r })), sleep(3000).then(() => 'still pending after 3s')]);
  console.log('set_cells after show:', J(res));
  console.log('modal in DOM?', await page.locator('[data-testid=confirm-summary]').count(), 'visible?', await page.locator('[data-testid=confirm-summary]').isVisible().catch(() => false));
  console.log('pending state', await page.evaluate(() => document.querySelector('.mantine-Modal-root') ? 'modal-root' : 'none'));
  await shot(page, 't9b');
  // try the in-page execute directly
  const direct = await page.evaluate(async () => {
    const r = window.__app.agentTools.execute('orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'direct' }] });
    return await Promise.race([r, new Promise((res) => setTimeout(() => res('pending 2s'), 2000))]);
  });
  console.log('direct execute:', J(direct), 'modal count', await page.locator('[data-testid=confirm-summary]').count());
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
