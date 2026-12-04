const { open } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForFunction(() => window.__agentTools);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  console.log('label 要発注:', JSON.stringify(await ex('inventory_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'equals', value: '要発注', values: null, to: null }], sort: null, search: null, hide: [], show: [] })));
  console.log('state:', JSON.stringify((await page.evaluate(() => window.__grid.getState())).filters.columnFilters));
  console.log(logs.join('\n'));
  await browser.close();
})();
