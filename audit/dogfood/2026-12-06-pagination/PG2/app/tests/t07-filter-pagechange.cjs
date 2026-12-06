const { open, shot, BASE, interesting, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/?page=7');
  await page.waitForSelector('.ssg-pager');
  await page.waitForTimeout(1500);
  const search = page.getByPlaceholder('Filter all columns');
  await search.click();
  await page.keyboard.type('ボルト');
  await page.waitForTimeout(1000);
  log('pageChanges', JSON.stringify(await page.evaluate(() => window.__log.pageChanges)));
  log('stateChanges', JSON.stringify(await page.evaluate(() => window.__log.stateChanges.map((s) => ({ page: s.page, pageSize: s.pageSize, g: s.filters.globalText })))));
  log('now', JSON.stringify((await state(page)).pageInfo));
  // clear the filter
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(1000);
  log('pageChanges2', JSON.stringify(await page.evaluate(() => window.__log.pageChanges.slice(1))));
  log('now2', JSON.stringify((await state(page)).pageInfo));
  // sort by clicking via column menu? use applyState sort
  await page.evaluate(() => window.__grid.setPage(9));
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await page.waitForTimeout(300);
  log('after sort', JSON.stringify((await state(page)).pageInfo), JSON.stringify(await page.evaluate(() => window.__log.pageChanges.slice(-2))));
  log('--- console ---');
  log(interesting(logs).join('\n'));
  await browser.close();
})();
