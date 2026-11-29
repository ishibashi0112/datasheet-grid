const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-col-group-cell');
  await page.waitForTimeout(1000);
  console.log(await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"]').evaluate((el) => el.outerHTML));
  console.log(await page.locator('.ssg-col-group-cell[data-ssg-col-group="attCur"]').evaluate((el) => el.outerHTML));
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-row')].map((r) => r.outerHTML.slice(0, 200))));
  await browser.close();
})();
