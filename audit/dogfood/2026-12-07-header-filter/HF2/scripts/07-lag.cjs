const { open, counts, filters, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  const bar = () => page.evaluate(() => document.querySelector('.ssg-bottom-bar')?.textContent.match(/Rows \d+ of \d+/)?.[0]);
  const inp = field(page, 'customer').locator('input');
  await inp.click();
  await page.keyboard.type('acme');
  await page.keyboard.press('Enter');
  console.log('right after Enter:', JSON.stringify(await counts(page)), await bar());
  await page.waitForTimeout(50);
  console.log('50ms after:', JSON.stringify(await counts(page)), await bar());
  await page.waitForTimeout(500);
  console.log('550ms after:', JSON.stringify(await counts(page)), await bar());
  console.log('counts seen in onFiltersChange:', JSON.stringify(await page.evaluate(() => window.__hf2.countsAtFiltersChange)));
  // compare: applyState path (existing API)
  const r = await page.evaluate(() => {
    const g = window.__hf2.grid;
    g.applyState({ filters: { columnFilters: { customer: { kind: 'text', value: 'globex' } } } });
    return { state: g.getState().filters.columnFilters, counts: g.getRowCounts() };
  });
  console.log('applyState sync:', JSON.stringify(r));
  await page.waitForTimeout(300);
  console.log('applyState later:', JSON.stringify(await counts(page)));
  console.log('counts seen in onFiltersChange:', JSON.stringify(await page.evaluate(() => window.__hf2.countsAtFiltersChange)));
  await browser.close();
})();
