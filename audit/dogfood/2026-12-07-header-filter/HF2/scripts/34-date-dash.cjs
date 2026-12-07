const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  const d = field(page, 'orderedAt').locator('input');
  for (const t of ['12/1-12/31', '1/1-1/31', '11/1-11/30', '12/1-5', '12/1/2026-12/31/2026', '2026/12/1-2026/12/31', '2026-12-01-2026-12-31', '12/1/2026xyz', '12/1/31', '12/1 12/31', '12.1-12.31', '>=12/1-12/31']) {
    await d.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(t); await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const inv = await d.getAttribute('aria-invalid');
    const f = await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.orderedAt?.condition ?? null);
    const n = await page.evaluate(() => window.__hf2.grid.getRowCounts().shown);
    await page.keyboard.press('Tab'); await page.waitForTimeout(100);
    const shown = await d.inputValue();
    console.log(t.padEnd(24), inv === 'true' ? 'INVALID' : 'ok     ', JSON.stringify(f), 'rows', n, '| field after leaving:', shown);
  }
  await browser.close();
})();
