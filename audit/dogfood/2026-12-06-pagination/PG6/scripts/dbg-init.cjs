const P = require('./pglib.cjs');
(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=1500&bar=default' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('pg6-orders-state', JSON.stringify({ version: 2, columnWidths: {}, filters: { globalText: '', columnFilters: {} }, sort: [], page: 2, pageSize: 100 })); });
  await page.reload();
  await page.waitForTimeout(300);
  console.log('during loading', JSON.stringify(await page.evaluate(() => { const s = window.__h.orders.getState(); return { page: s.page, pageSize: s.pageSize, info: window.__h.orders.getPageInfo() }; })));
  console.log('pager during loading', await P.pagerButtons(page));
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(500);
  console.log('after', await P.pageInfo(page));
  console.log((await P.takeLog(page)).filter((l) => l.name !== 'canEditCell').map((l) => l.name + JSON.stringify(l.data).slice(0, 200)));
  await browser.close();
})();
