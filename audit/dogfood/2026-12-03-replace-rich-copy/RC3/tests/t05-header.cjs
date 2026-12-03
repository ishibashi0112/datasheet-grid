const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5663/?rows=2000');
  const html = await page.evaluate(() => document.querySelector('[role=columnheader][data-ssg-col-key="maker"], .ssg-header-cell[data-ssg-col-key="maker"]')?.outerHTML);
  console.log(html?.slice(0, 2500));
  await browser.close();
})();
