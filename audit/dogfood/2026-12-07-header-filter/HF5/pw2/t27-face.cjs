const { open, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page } = await open('', { dsf: 2 });
  const inp = await filterInput(page, 'count');
  await page.locator('[data-ssg-header-filter-key="count"] select').selectOption('lt');
  await inp.click(); await page.keyboard.type('10..20'); await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const cb = await page.locator('[data-ssg-header-filter-key="count"]').boundingBox();
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t27-face-mismatch.png', clip: { x: 14, y: 140, width: 640, height: 120 } });
  console.log('face=', await page.locator('[data-ssg-header-filter-key="count"] .ssg-header-filter-operator-face').innerText(), 'chip=', await page.locator('.ssg-filter-chip, [class*="chip-bar"] [class*="chip"]').first().innerText().catch(() => ''), 'f=', JSON.stringify(await page.evaluate(() => window.__grid.getState().filters.columnFilters.count.condition)));
  await browser.close();
})();
