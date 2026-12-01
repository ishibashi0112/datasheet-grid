const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open();
  const b = await L.cellBox(page, 'corp', 'budget');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(1200);
  console.log('切れた集計のツールチップ', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip, [role="tooltip"]')].map((e) => e.textContent)));
  const t = await page.locator('.ssg-total-row [data-ssg-col-key="budget"]').boundingBox();
  await page.mouse.move(5, 5); await page.waitForTimeout(300);
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
  await page.waitForTimeout(1200);
  console.log('合計行のツールチップ', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip, [role="tooltip"]')].map((e) => e.textContent)));
  await browser.close();
})();
