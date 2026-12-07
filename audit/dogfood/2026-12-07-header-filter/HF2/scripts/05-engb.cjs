const { open, filters, field } = require('./lib.cjs');
(async () => {
  for (const locale of ['en-GB', 'de-DE']) {
    const { browser, page } = await open('/orders', { locale });
    await page.click('[data-testid=clear]');
    const d = field(page, 'orderedAt').locator('input');
    for (const t of ['1/12', '01/12/2026', '1.12.2026', '13/1']) {
      await d.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(t); await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
      console.log(locale, t, await d.getAttribute('aria-invalid'), JSON.stringify((await filters(page)).columnFilters.orderedAt?.condition));
    }
    // what does the cell editor show for dates and the filter popover?
    await browser.close();
  }
})();
