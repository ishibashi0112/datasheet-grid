const { open, shot, headerInfo, colHeaders } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForTimeout(1000);
  console.log(await shot(page, '01-first'));
  console.log(JSON.stringify(await headerInfo(page), null, 0));
  console.log(JSON.stringify(await colHeaders(page), null, 0));
  const html = await page.evaluate(() => document.querySelector('[role="columnheader"]:not(.ssg-col-group-cell)')?.outerHTML.slice(0, 800));
  console.log(html);
  const ghtml = await page.evaluate(() => document.querySelector('.ssg-col-group-cell')?.outerHTML.slice(0, 1500));
  console.log(ghtml);
  console.log(logs.join('\n'));
  await browser.close();
})();
