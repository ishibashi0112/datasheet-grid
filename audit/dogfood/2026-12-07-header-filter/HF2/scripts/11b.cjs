const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(400);
  console.log(await field(page, 'amount').evaluate((el) => el.outerHTML));
  await browser.close();
})();
