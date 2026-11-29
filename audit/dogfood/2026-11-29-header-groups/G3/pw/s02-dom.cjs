const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const h = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].slice(1,4).map(e => e.outerHTML.slice(0, 1200)));
  console.log(h.join('\n\n'));
  const rows = await page.evaluate(() => [...document.querySelectorAll('[role="row"]')].slice(0,6).map(e => e.outerHTML.slice(0, 400)));
  console.log(rows.join('\n\n'));
  const cell = await page.evaluate(() => document.querySelector('[role="gridcell"]')?.outerHTML.slice(0, 600));
  console.log(cell);
  await browser.close();
})();
