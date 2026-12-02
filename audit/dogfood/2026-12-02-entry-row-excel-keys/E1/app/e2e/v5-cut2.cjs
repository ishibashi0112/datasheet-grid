const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open({ dsf: 2 });
  await L.clickCell(page, 'o-3', 'productCode'); await L.clickCell(page, 'o-5', 'qty', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+x'); await page.waitForTimeout(300);
  await L.clickCell(page, 'o-8', 'productCode'); await page.waitForTimeout(400);
  const g = await page.locator('.ssg-root').boundingBox();
  await L.shot(page, 'v-light-cut-moved', { x: g.x, y: g.y + 40, width: 1000, height: 400 });
  console.log(await page.evaluate(() => { const o = document.querySelector('.ssg-copy-range-overlay'); return o ? o.outerHTML.slice(0, 600) : 'none'; }));
  await browser.close();
})();
