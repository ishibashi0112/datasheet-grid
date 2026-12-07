const { open, counts, filters, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  const d = field(page, 'orderedAt').locator('input');
  await d.click();
  await page.keyboard.type('Dec 1');
  await page.waitForTimeout(600);
  console.log(await field(page, 'orderedAt').evaluate((el) => el.outerHTML));
  await page.mouse.move(10, 10);
  await d.hover();
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500);
    const t = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => /Not a date|例:|e\.g\./.test(e.textContent || '') && e.children.length === 0).map((e) => e.className + ':' + e.textContent));
    console.log(i, t);
  }
  // now count-lag check
  for (const t of ['>=2025-12-01..', '..2026-01-31', '<=2026-01-31']) {
    await d.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(t); await page.keyboard.press('Enter');
    const c1 = (await counts(page)).shown;
    await page.waitForTimeout(800);
    const c2 = (await counts(page)).shown;
    const exp = await page.evaluate((f) => window.__hf2.rows().filter((r) => f.condition.mode === 'onOrBefore' ? r.orderedAt <= f.condition.value : r.orderedAt >= f.condition.value).length, (await filters(page)).columnFilters.orderedAt);
    console.log(t, c1, c2, 'expected', exp, JSON.stringify((await filters(page)).columnFilters.orderedAt));
  }
  await browser.close();
})();
