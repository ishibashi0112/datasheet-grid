const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees/bad-groups');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1500);
  console.log('groups:', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.getAttribute('data-ssg-col-group') + ':' + e.textContent + ':' + e.getAttribute('aria-colspan')).join(' ')));
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1000);
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('basic', false); window.__grid.setColumnGroupOpen('nope', false); window.__grid.applyState({ closedColumnGroups: ['basic', 'contact', 'xxx'] }); });
  await page.waitForTimeout(500);
  console.log('closed after applyState:', await page.evaluate(() => window.__grid.getState().closedColumnGroups));
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
