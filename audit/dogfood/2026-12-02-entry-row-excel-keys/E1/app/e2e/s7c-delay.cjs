const { openMin } = require('./min-lib.cjs');
(async () => {
  for (const hold of [0, 5, 16, 33, 50]) {
    const { browser, page } = await openMin('n=10');
    await page.evaluate(() => { window.__seen = null; document.querySelector('[data-testid=outside]').addEventListener('click', () => { window.__seen = { rows: window.__min.rows().length, added: window.__min.grid().getChanges().addedCount }; }); });
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
    await page.keyboard.type('X-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
    const b = await page.locator('[data-testid=outside]').boundingBox();
    await page.mouse.move(b.x + 10, b.y + 5);
    await page.mouse.down(); if (hold) await page.waitForTimeout(hold); await page.mouse.up();
    await page.waitForTimeout(300);
    console.log('hold', hold, 'ms → click handler saw', JSON.stringify(await page.evaluate(() => window.__seen)), 'final rows', await page.evaluate(() => window.__min.rows().length));
    await browser.close();
  }
})();
