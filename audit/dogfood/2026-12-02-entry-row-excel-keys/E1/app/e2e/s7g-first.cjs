// 入力行の最初の値を打ってエディタが開いたまま: 外を押す / 別の行を押す / 表の外へ Tab で出す / 保存ボタン(本アプリ)
const { openMin } = require('./min-lib.cjs');
(async () => {
  for (const how of ['outside-button', 'other-row', 'body-blank', 'second-value-then-outside']) {
    const { browser, page } = await openMin('n=10');
    const st = () => page.evaluate(() => ({ rows: window.__min.rows().length, newRow: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), focus: document.activeElement?.tagName }));
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
    await page.keyboard.type('X-1');
    if (how === 'second-value-then-outside') { await page.keyboard.press('Tab'); await page.keyboard.type('N1'); }
    await page.waitForTimeout(100);
    if (how === 'outside-button' || how === 'second-value-then-outside') { const b = await page.locator('[data-testid=outside]').boundingBox(); await page.mouse.move(b.x + 10, b.y + 5); await page.mouse.down(); await page.waitForTimeout(100); await page.mouse.up(); }
    if (how === 'other-row') { const c = await page.locator('.ssg-body-row[data-row-key="r3"] [data-ssg-col-key="name"]').first().boundingBox(); await page.mouse.click(c.x + 20, c.y + 10, { delay: 100 }); }
    if (how === 'body-blank') { await page.mouse.click(800, 650, { delay: 100 }); }
    await page.waitForTimeout(500);
    console.log(how.padEnd(28), JSON.stringify(await st()));
    await browser.close();
  }
})();
