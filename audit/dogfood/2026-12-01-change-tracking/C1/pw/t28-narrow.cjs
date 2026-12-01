const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open({ viewport: { width: 820, height: 800 } });
  await page.evaluate(() => window.__grid.current.applyRows((prev) => prev.map((r, i) => (i < 1234 ? { ...r, stock: (r.stock ?? 0) + 1, price: (r.price ?? 0) + 1 } : r))));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'P-00002', 'price');
  await L.clickCell(page, 'P-00005', 'stock', { shift: true });
  await page.waitForTimeout(300);
  const bar = await page.locator('.ssg-bar--bottom').boundingBox();
  await page.locator('.ssg-bar--bottom').screenshot({ path: 'shots/28-narrow-bar.png' });
  await L.shot(page, '28-narrow-top', { clip: { x: 0, y: 0, width: 820, height: 200 } });
  console.log(await page.locator('.ssg-bar--bottom').innerText());
  await browser.close();
})();
