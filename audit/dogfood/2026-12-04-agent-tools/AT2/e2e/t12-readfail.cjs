const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; });
  await sleep(800);
  await page.evaluate(() => { window.__server.readFail = 'always'; });
  const sv = await call(page, 'orders_set_view', { mode: 'replace', filters: [{ column: 'customer', op: 'contains', value: 'Kobe', values: null, to: null }], sort: null, search: null, hide: [], show: [] });
  console.log('set_view (server will fail)', J(sv));
  await sleep(1500);
  const gv = await call(page, 'orders_get_view', {});
  console.log('get_view after failure', J({ view: gv.view, rowCounts: gv.rowCounts }));
  console.log('read_rows after failure', J(await call(page, 'orders_read_rows', { start: 0, count: 5, columns: ['orderNo', 'customer'] })));
  console.log('grid text:', J(await page.locator('.ssg-root').evaluate((el) => (el.innerText.match(/Couldn.t[^\n]*|failed[^\n]*/i) || [''])[0])));
  await shot(page, 't12-readfail');
  // default every-5th failure mode: count how often an AI page-through hits an error
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 1500));
  await browser.close();
})();
