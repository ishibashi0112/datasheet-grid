const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const info = (page) => page.evaluate(() => {
  const rows = [...document.querySelectorAll('[role=row][data-row-key]')];
  const b = document.querySelector('.ssg-root [role=grid]')?.getBoundingClientRect();
  const visible = [...new Set(rows.filter((r) => { const rb = r.getBoundingClientRect(); return rb.top >= 0 && rb.bottom <= innerHeight; }).map((r) => r.getAttribute('data-row-key')))];
  return { pi: window.__grid.getPageInfo(), firstVisible: visible[0], lastVisible: visible[visible.length - 1], nVisible: visible.length, pc: window.__log.pageChanges.length, url: location.search, active: window.__grid.getActiveCell() };
});
(async () => {
  const { browser, page, logs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(BASE + '/auto');
  await page.waitForTimeout(2000);
  log('start', JSON.stringify(await info(page)));
  await page.evaluate(() => window.__grid.setPage(9));
  await page.waitForTimeout(300);
  // select a cell on 3rd row of the page
  await page.evaluate(() => { const p = window.__grid.getPageInfo(); window.__grid.selectCell(p.firstRow + 2, 3); });
  await page.waitForTimeout(200);
  log('page 10', JSON.stringify(await info(page)));
  // address bar shows: height shrinks in steps
  for (const h of [830, 810, 790, 780]) { await page.setViewportSize({ width: 390, height: h }); await page.waitForTimeout(60); }
  await page.waitForTimeout(500);
  log('h=780', JSON.stringify(await info(page)));
  await shot(page, 'auto-780.png');
  for (const h of [800, 844]) { await page.setViewportSize({ width: 390, height: h }); await page.waitForTimeout(60); }
  await page.waitForTimeout(500);
  log('h=844 back', JSON.stringify(await info(page)));
  // rotate
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  log('landscape', JSON.stringify(await info(page)));
  await shot(page, 'auto-landscape.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  log('portrait again', JSON.stringify(await info(page)));
  log('pageChanges', JSON.stringify(await page.evaluate(() => window.__log.pageChanges.map((p) => `${p.page}/${p.pageCount}@${p.pageSize}`))));
  // setPageSize on auto grid should do nothing
  await page.evaluate(() => window.__grid.setPageSize(100));
  await page.waitForTimeout(200);
  log('after setPageSize(100)', JSON.stringify((await info(page)).pi));
  log('state pageSize', JSON.stringify(await page.evaluate(() => { const s = window.__grid.getState(); return { page: s.page, pageSize: s.pageSize }; })));
  const c = interesting(logs); if (c.length) log('console', c.join('\n'));
  await browser.close();
})();
