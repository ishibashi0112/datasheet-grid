const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch({ query: '?initial=off&depth=all' });
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].find((r) => !r.querySelector('.ssg-tree-toggle')).querySelector('.ssg-tree-cell').outerHTML));
  await browser.close();
})();
