const { open } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForFunction(() => window.__agentTools);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  console.log('injected row:', JSON.stringify(await ex('inventory_read_rows', { start: 41, count: 1, columns: ['code', 'name'] })));
  console.log('hide not allowed:', JSON.stringify(await ex('inventory_set_view', { mode: 'refine', filters: [], sort: null, search: null, hide: ['price'], show: [] })));
  console.log('refine add:', JSON.stringify(await ex('inventory_set_view', { mode: 'refine', filters: [{ column: 'warehouse', op: 'equals', value: 'osaka', values: null, to: null }], sort: null, search: null, hide: [], show: [] })));
  console.log('refine add2:', JSON.stringify(await ex('inventory_set_view', { mode: 'refine', filters: [{ column: 'price', op: 'between', value: '1000', to: '5000', values: null }], sort: [{ column: 'price', direction: 'asc' }], search: null, hide: [], show: [] })));
  const v = await ex('inventory_get_view', {});
  console.log('view:', JSON.stringify(v.view), JSON.stringify(v.rowCounts));
  console.log('bad op:', JSON.stringify(await ex('inventory_set_view', { mode: 'refine', filters: [{ column: 'name', op: '>', value: '3', values: null, to: null }], sort: null, search: null, hide: [], show: [] })));
  console.log('label value:', JSON.stringify(await ex('inventory_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'equals', value: '発注済み', values: null, to: null }], sort: null, search: null, hide: [], show: [] })));
  console.log('state:', JSON.stringify((await page.evaluate(() => window.__grid.getState())).columnFilters));
  console.log('getRowCounts:', JSON.stringify(await page.evaluate(() => window.__grid.getRowCounts())), 'getRowKey(0):', await page.evaluate(() => window.__grid.getRowKey(0)), 'getRowKey(9999):', await page.evaluate(() => window.__grid.getRowKey(9999)));
  await page.screenshot({ path: '../shots/s13.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
