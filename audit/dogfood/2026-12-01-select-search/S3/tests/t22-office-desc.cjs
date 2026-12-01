const { launch, BASE, cellOf } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  await cellOf(page, 'E00006', 'office').dblclick();
  await page.waitForTimeout(200);
  console.log(await page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.outerHTML.slice(0, 700)));
  await browser.close();
})();
