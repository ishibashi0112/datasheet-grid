const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'arrival').click();
  await page.keyboard.type('>=1/1', { delay: 20 });
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: { arrival: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-06-01' }, set: null } } } }));
  await page.waitForTimeout(50);
  console.log('right after', JSON.stringify((await L.filters(page)).columnFilters), 'field', await L.input(page, 'arrival').inputValue());
  await L.settle(page, 800);
  console.log('later', JSON.stringify((await L.filters(page)).columnFilters), 'field', await L.input(page, 'arrival').inputValue(), (await L.counts(page)).shown, 'log', JSON.stringify((await page.evaluate(() => window.__filterLog.map(f => JSON.stringify(f.columnFilters))))));
  await browser.close();
})();
