const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const sort = () => page.evaluate(() => JSON.stringify(window.__grid.getState().sort));
  await page.evaluate(() => window.__grid.applyState({ sort: [{ key: 'price', direction: 'desc' }] }));
  await page.waitForTimeout(300);
  console.log('a no pending:', await sort());
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await page.waitForTimeout(300);
  await L.input(page, 'price').click();
  await page.keyboard.type('>=60000', { delay: 30 });
  await page.evaluate(() => window.__grid.applyState({ sort: [{ key: 'price', direction: 'desc' }] }));
  await page.waitForTimeout(50);
  console.log('b right after:', await sort(), JSON.stringify((await L.filters(page)).columnFilters));
  await page.waitForTimeout(600);
  console.log('b after debounce:', await sort(), JSON.stringify((await L.filters(page)).columnFilters));
  // c: focus in field, no typing, applyState sort
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await L.input(page, 'stock').click();
  await page.evaluate(() => window.__grid.applyState({ sort: [{ key: 'stock', direction: 'asc' }] }));
  await page.waitForTimeout(600);
  console.log('c focus only:', await sort());
  // d: typing pending, applyState with full getState (filters + sort)
  await page.keyboard.type('>=10', { delay: 30 });
  await page.evaluate(() => { const s = window.__grid.getState(); window.__grid.applyState({ ...s, sort: [{ key: 'price', direction: 'asc' }] }); });
  await page.waitForTimeout(700);
  console.log('d full state:', await sort(), JSON.stringify((await L.filters(page)).columnFilters));
  // e: typing pending, sort via column menu keyboard? use header click sorting? (列メニュー)
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
