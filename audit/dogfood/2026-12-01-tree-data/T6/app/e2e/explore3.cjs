const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch();
  const h = await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="left"]').outerHTML.slice(0, 1200));
  console.log(h);
  await browser.close();
})();
