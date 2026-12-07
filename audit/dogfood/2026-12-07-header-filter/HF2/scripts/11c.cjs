const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(400);
  for (const k of ['orderNo', 'amount', 'orderedAt']) console.log(k, await field(page, k).locator('select').evaluate((s) => [...s.options].map((o) => o.value).join(',')));
  await browser.close();
})();
