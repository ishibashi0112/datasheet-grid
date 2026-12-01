const { launch, BASE, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1500);
  const html = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.ssg-body-cell')].slice(0, 14);
    return cells.map((c) => c.outerHTML.slice(0, 300)).join('\n');
  });
  console.log(html);
  const rowHtml = await page.evaluate(() => document.querySelector('[data-row-key]')?.outerHTML.slice(0, 500));
  console.log('ROW', rowHtml);
  await page.screenshot({ path: shot('00-initial.png') });
  console.log(JSON.stringify(logs, null, 1));
  await browser.close();
})();
