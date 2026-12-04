const { open } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForFunction(() => window.__agentTools);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  // 人が原価の列で絞り込む(列メニューのフィルター)
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: { cost: { kind: 'number', raw: '>= 10000', parsed: { mode: 'comparison', operator: '>=', value: 10000 } } } }, sort: [{ columnKey: 'cost', direction: 'desc' }] }));
  await page.waitForTimeout(500);
  console.log('state', JSON.stringify((await page.evaluate(() => window.__grid.getState())).filters), JSON.stringify(await page.evaluate(() => window.__grid.getRowCounts())));
  await page.screenshot({ path: '../shots/s14-costfilter.png' });
  const v = await ex('inventory_get_view', {});
  console.log('get_view view', JSON.stringify(v.view), JSON.stringify(v.rowCounts), JSON.stringify(v.allowed));
  const r = await ex('inventory_set_view', { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [] });
  console.log('replace empty ->', JSON.stringify(r));
  const rr = await ex('inventory_read_rows', { start: 0, count: 3, columns: ['code', 'price'] });
  console.log('read_rows ->', JSON.stringify(rr));
  console.log(logs.join('\n'));
  await browser.close();
})();
