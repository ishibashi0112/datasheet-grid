const { open, shot, BASE, interesting, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const look = (page) => page.evaluate(() => {
  const root = document.querySelector('.ssg-root');
  const grid = document.querySelector('[role="grid"]');
  return {
    rootLoading: root?.classList.contains('ssg-root--loading'),
    busy: grid?.getAttribute('aria-busy'),
    bar: !!document.querySelector('.ssg-refetch-bar'),
    bottom: document.querySelector('.ssg-pager')?.closest('[class*="bar"]')?.textContent?.slice(0, 120),
    counts: [...document.querySelectorAll('.ssg-root *')].find((e) => /Loading/.test(e.textContent) && e.children.length === 0)?.textContent,
    skeleton: document.querySelectorAll('[class*="skeleton"]').length,
  };
});
(async () => {
  const { browser, page, logs } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/?page=5');
  await page.waitForSelector('.ssg-pager');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__simFail = '0'; window.__simDelay = 2500; });
  log('start', JSON.stringify(await state(page)));
  await clickCell(page, 'SKU-00205', 'qty');
  // reload with rows (loading with rows)
  await page.getByTestId('warehouse').selectOption('osaka');
  await page.waitForTimeout(400);
  log('loading look', JSON.stringify(await look(page)));
  await shot(page, 'loading-with-rows.png');
  // try to type into a cell during loading
  await clickCell(page, 'SKU-00206', 'qty');
  await page.keyboard.type('5');
  await page.waitForTimeout(150);
  log('editor open?', await page.evaluate(() => !!document.querySelector('.ssg-root input:not([type=checkbox]):not([placeholder]), .ssg-root textarea')));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(150);
  log('save label during loading', await page.getByTestId('save').textContent());
  // try to change page during loading
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(200);
  log('page during loading', JSON.stringify((await state(page)).pageInfo));
  await page.waitForTimeout(3000);
  log('after load', JSON.stringify(await state(page)), JSON.stringify(await look(page)));
  await shot(page, 'after-warehouse-osaka.png');

  // go to last page, then change to a smaller warehouse
  const pc = (await state(page)).pageInfo.pageCount;
  await page.evaluate((p) => window.__grid.setPage(p - 1), pc);
  await page.waitForTimeout(200);
  log('last page', JSON.stringify((await state(page)).pageInfo));
  await page.evaluate(() => { window.__simDelay = 800; });
  // filter in-grid via global search to shrink, check page goes to 1
  const search = page.getByPlaceholder('Filter all columns');
  await search.click();
  await page.keyboard.type('ボルト');
  await page.waitForTimeout(800);
  log('after search', JSON.stringify((await state(page)).pageInfo), JSON.stringify((await state(page)).url));
  log('pageChanges', JSON.stringify(await page.evaluate(() => window.__log.pageChanges.map((p) => p.page + '/' + p.pageCount))));
  log('--- console ---');
  log(interesting(logs).join('\n'));
  await browser.close();
})();
