const L = require('./lib');
(async () => {
  const { browser, page } = await L.launch();
  await L.openWbs(page);
  console.log(await page.evaluate(() => document.querySelector('[role=columnheader][data-ssg-col-key=effort], .ssg-header-row [data-ssg-col-key=effort]')?.outerHTML));
  const hs = await page.evaluate(() => [...document.querySelectorAll('[role=columnheader]')].map((h) => h.outerHTML.slice(0, 300)).slice(0, 4));
  console.log(hs.join('\n'));
  await browser.close();
})();
