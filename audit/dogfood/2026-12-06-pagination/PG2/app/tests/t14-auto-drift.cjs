const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const info = (page) => page.evaluate(() => ({ pi: window.__grid.getPageInfo(), active: window.__grid.getActiveCell(), pc: window.__log.pageChanges.length }));
(async () => {
  const { browser, page, logs } = await open({ viewport: { width: 1280, height: 800 } });
  await page.goto(BASE + '/auto');
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__grid.setPage(9));
  await page.waitForTimeout(300);
  const s = await info(page);
  log('start page 10', JSON.stringify(s));
  // single step shrink then grow back
  await page.setViewportSize({ width: 1280, height: 700 }); await page.waitForTimeout(400);
  log('h700', JSON.stringify(await info(page)));
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(400);
  log('h800 back (1 step)', JSON.stringify(await info(page)));
  // window drag: 10px steps down to 600 and back
  await page.evaluate(() => window.__grid.setPage(9));
  await page.waitForTimeout(300);
  log('reset page 10', JSON.stringify(await info(page)));
  for (let h = 790; h >= 600; h -= 10) { await page.setViewportSize({ width: 1280, height: h }); await page.waitForTimeout(30); }
  for (let h = 610; h <= 800; h += 10) { await page.setViewportSize({ width: 1280, height: h }); await page.waitForTimeout(30); }
  await page.waitForTimeout(400);
  log('after drag down/up', JSON.stringify(await info(page)));
  log('pageChanges total', await page.evaluate(() => window.__log.pageChanges.length));
  await browser.close();
})();
