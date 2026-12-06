const { open, BASE } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto(BASE + '/empty?page=5');
  await page.waitForTimeout(300);
  console.log('while empty', JSON.stringify(await page.evaluate(() => ({ info: window.__grid.getPageInfo(), state: (({ page, pageSize }) => ({ page, pageSize }))(window.__grid.getState()), range: document.querySelector('.ssg-pager-range')?.textContent, cur: document.querySelector('[aria-current="page"]')?.textContent }))));
  await page.waitForTimeout(2500);
  console.log('after', JSON.stringify(await page.evaluate(() => ({ info: window.__grid.getPageInfo(), state: (({ page, pageSize }) => ({ page, pageSize }))(window.__grid.getState()), stateChanges: window.__log.stateChanges.map((s) => s.page) }))));
  await browser.close();
})();
