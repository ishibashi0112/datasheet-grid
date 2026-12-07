const { open, counts, filters, expected, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  const d = field(page, 'orderedAt').locator('input');
  const inputs = ['>=12/1', '12/1', '1/12', '12/1..12/31', '>=12/1/2026', '12/01/2026', '2026-12-01', '2026/12/1', 'Dec 1', '>=Dec 1, 2026', '1 Dec 2026', '>12/1', '<12/1', '<=2026-03-31', '!=2026-12-05', '20261205', '12/5', '2026-02-30', '13/1', '>=2025-12-01..', '..2026-01-31'];
  for (const t of inputs) {
    await d.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const f = (await filters(page)).columnFilters.orderedAt;
    const inv = await d.getAttribute('aria-invalid');
    const tip = await d.evaluate((el) => el.title || el.parentElement?.title || '');
    console.log(t.padEnd(16), '|', inv === 'true' ? 'INVALID' : 'ok     ', '|', (await counts(page)).shown, '|', JSON.stringify(f), tip ? '| title=' + tip : '');
  }
  // what does the field show after blur for a valid one
  await d.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('12/1..12/31'); await page.keyboard.press('Enter');
  await page.click('h1'); await page.waitForTimeout(200);
  console.log('after blur shows:', await d.inputValue());
  // hover the invalid one for tooltip
  await d.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('Dec 1');
  await page.waitForTimeout(500);
  await d.hover();
  await page.waitForTimeout(1200);
  const tips = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip, [role=tooltip]')].map((t) => t.textContent));
  console.log('tooltips:', tips);
  await page.screenshot({ path: 'shots/03-invalid-date.png', clip: { x: 0, y: 90, width: 1100, height: 200 } });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
