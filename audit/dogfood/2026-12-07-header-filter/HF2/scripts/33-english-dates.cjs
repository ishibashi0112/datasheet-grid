const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  const d = field(page, 'orderedAt').locator('input');
  for (const t of ['Dec 1', 'December 1', 'Dec 1 2026', 'Dec 1, 2026', '1 Dec', '1 Dec 2026', '12/1/26', '12-1', '2026-12', 'Dec 2026', 'today', '>=Dec 1, 2026..', '12/1 - 12/31', '12/1-12/31', '12/1 to 12/31', '>= 12/1', '=> 12/1']) {
    await d.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(t); await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    const inv = await d.getAttribute('aria-invalid');
    const f = await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.orderedAt?.condition ?? null);
    console.log(t.padEnd(18), inv === 'true' ? 'INVALID' : 'ok     ', JSON.stringify(f));
  }
  const a = field(page, 'amount').locator('input');
  for (const t of ['$1,000', '>$1000', '1k', '1,000.50', '-5', '<-5', '>= 1000', '> 1,000', '100-500', '100 - 500', '100 to 500', '1.000,50']) {
    await a.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(t); await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    const inv = await a.getAttribute('aria-invalid');
    const f = await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.amount?.parsed ?? null);
    console.log(('amount ' + t).padEnd(18), inv === 'true' ? 'INVALID' : 'ok     ', JSON.stringify(f));
  }
  await browser.close();
})();
