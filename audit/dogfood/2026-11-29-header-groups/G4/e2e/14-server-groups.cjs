const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees/server-groups');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1200);
  console.log(await page.evaluate(() => ({ inner: document.querySelector('.ssg-inner-row').style.width, closed: window.__grid.getState().closedColumnGroups, headers: [...document.querySelectorAll('.ssg-header-row .ssg-header-cell[data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).join(','), groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.textContent + (e.classList.contains('ssg-col-group-cell--closed') ? '(closed)' : '')).join(',') })));
  await page.screenshot({ path: 'shots/14-server-groups.png', clip: { x: 0, y: 110, width: 1400, height: 250 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
