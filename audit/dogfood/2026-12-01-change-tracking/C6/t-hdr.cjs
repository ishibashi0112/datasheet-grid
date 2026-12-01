const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch('http://localhost:5626/?n=1000');
  const h = await page.evaluate(() => document.querySelector('[role="columnheader"][data-ssg-col-key="qty"], .ssg-header-cell[data-ssg-col-key="qty"]')?.outerHTML?.slice(0, 2000));
  console.log(h);
  await browser.close();
})();
