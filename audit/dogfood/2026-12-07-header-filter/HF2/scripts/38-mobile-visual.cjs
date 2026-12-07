const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dpr: 2 });
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(500);
  const fr = await page.locator('.ssg-header-filter-row').first().boundingBox();
  await page.screenshot({ path: 'shots/38-mobile-ops-header.png', clip: { x: 0, y: fr.y - 45, width: 390, height: 140 } });
  // tap the amount summary (2 conditions) -> popover
  // scroll so amount is visible: tap-scroll via grid API
  await page.evaluate(() => window.__hf2.grid.setScrollPosition({ left: 330 }));
  await page.waitForTimeout(400);
  const sb = await field(page, 'amount').locator('.ssg-header-filter-summary').boundingBox();
  console.log('summary box', JSON.stringify(sb));
  if (sb) {
    await page.touchscreen.tap(sb.x + 20, sb.y + sb.height / 2);
    await page.waitForTimeout(900);
    const pb = await page.locator('.ssg-filter-popover').boundingBox();
    console.log('popover box on mobile', JSON.stringify(pb), 'viewport 390x844');
    await page.screenshot({ path: 'shots/38-mobile-summary-popover.png' });
    await page.locator('.ssg-filter-popover').getByRole('button', { name: 'Clear' }).first().tap().catch(() => {});
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
  }
  // tap the × on orderedAt
  await page.evaluate(() => window.__hf2.grid.setScrollPosition({ left: 400 }));
  await page.waitForTimeout(400);
  const cx = await field(page, 'orderedAt').locator('.ssg-header-filter-clear').boundingBox();
  console.log('× box', JSON.stringify(cx));
  if (cx) { await page.touchscreen.tap(cx.x + cx.width / 2, cx.y + cx.height / 2); await page.waitForTimeout(600); }
  console.log('after × tap:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters)));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
