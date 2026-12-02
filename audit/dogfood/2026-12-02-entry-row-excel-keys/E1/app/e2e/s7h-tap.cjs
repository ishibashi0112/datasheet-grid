// 入力行の下書きのまま、外のボタンをタッチでタップ(touchscreen.tap)
const { openMin } = require('./min-lib.cjs');
(async () => {
  const { browser, page } = await openMin('n=10', { hasTouch: true });
  await page.evaluate(() => { window.__seen = null; document.querySelector('[data-testid=outside]').addEventListener('click', () => { window.__seen = { rows: window.__min.rows().length, added: window.__min.grid().getChanges().addedCount }; }); });
  await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
  await page.keyboard.type('X-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  const b = await page.locator('[data-testid=outside]').boundingBox();
  await page.touchscreen.tap(b.x + 10, b.y + 5);
  await page.waitForTimeout(300);
  console.log('tap → click handler saw', JSON.stringify(await page.evaluate(() => window.__seen)), 'final rows', await page.evaluate(() => window.__min.rows().length));
  await browser.close();
})();
