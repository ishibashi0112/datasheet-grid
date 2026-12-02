// 下書き(編集していない)のまま、外のチェックボックス(入力行 / 表を表示)を人の速さで押す
const { open, rowsLen } = require('./lib.cjs');
(async () => {
  for (const [target, holdMs] of [['#toggle-new-row', 0], ['#toggle-new-row', 120], ['#toggle-grid', 0], ['#toggle-grid', 120], ['#subject', 0]]) {
    const { browser, page, logs } = await open('?rows=100');
    await page.click('#btn-add'); await page.keyboard.type('draft-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
    const b = await page.locator(target).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down(); await page.waitForTimeout(holdMs); await page.mouse.up();
    await page.waitForTimeout(300);
    console.log(target, 'hold', holdMs, 'ms -> rows', await rowsLen(page), 'last', await page.evaluate(() => window.__e5.rows().at(-1).code), 'added', await page.evaluate(() => window.__e5.summary().addedCount));
    await browser.close();
  }
})();
