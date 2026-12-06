const { open, BASE, interesting, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/?page=10');
  await page.waitForSelector('.ssg-pager');
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const calls = [];
    const g = window.__grid;
    const before = window.__log.pageChanges.length;
    g.applyState({ filters: { columnFilters: { warehouse: { kind: 'set', values: ['osaka'] } } } });
    return { syncInfo: g.getPageInfo(), calls: window.__log.pageChanges.slice(before) };
  });
  await page.waitForTimeout(500);
  log('apply col filter', JSON.stringify(r));
  log('after', JSON.stringify((await state(page)).pageInfo), JSON.stringify(await page.evaluate(() => window.__log.pageChanges)));
  log('state', JSON.stringify(await page.evaluate(() => window.__grid.getState().filters)));
  log(interesting(logs).join('\n'));
  await browser.close();
})();
