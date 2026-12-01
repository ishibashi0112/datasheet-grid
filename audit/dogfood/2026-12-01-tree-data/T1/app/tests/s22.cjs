const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open();
  await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '企画' } }));
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => { const u = document.querySelector('.ssg-body-row--tree-unmatched [data-ssg-col-key="manager"]'); return { unmatched: getComputedStyle(u.querySelector('.ssg-cell-value')).color, bg: getComputedStyle(u).backgroundColor }; }));
  await browser.close();
})();
