const { open, counts, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  // open the customer filter popover from the field with Alt+Down
  await field(page, 'customer').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForSelector('.ssg-filter-popover');
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => document.activeElement.outerHTML.slice(0, 200)));
  await page.keyboard.type('globex');
  await page.waitForTimeout(400);
  console.log('popover live?', JSON.stringify(await counts(page)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('after Enter in popover', JSON.stringify(await counts(page)));
  console.log('counts seen in onFiltersChange:', JSON.stringify(await page.evaluate(() => window.__hf2.countsAtFiltersChange)));
  console.log('filtersLog:', JSON.stringify(await page.evaluate(() => window.__hf2.filtersLog.map((f) => f.columnFilters))));
  await browser.close();
})();
