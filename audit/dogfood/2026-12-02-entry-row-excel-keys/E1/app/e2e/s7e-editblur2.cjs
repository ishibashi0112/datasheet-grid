// 入力行のエディタが開いたまま外のボタンを押す(押す時間を変える)→ 行になるか / 下書きのままか
const { openMin } = require('./min-lib.cjs');
(async () => {
  for (const hold of [0, 30, 100]) {
    const { browser, page } = await openMin('n=10');
    const st = () => page.evaluate(() => ({ rows: window.__min.rows().length, newRow: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), text: document.querySelector('.ssg-body-row--new')?.innerText.replace(/\s+/g, ' '), focus: document.activeElement?.tagName + '.' + document.activeElement?.className }));
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
    await page.keyboard.type('X-1'); await page.waitForTimeout(100);
    const b = await page.locator('[data-testid=outside]').boundingBox();
    await page.mouse.move(b.x + 10, b.y + 5);
    await page.mouse.down(); if (hold) await page.waitForTimeout(hold); await page.mouse.up();
    await page.waitForTimeout(400);
    console.log('hold', hold, JSON.stringify(await st()));
    // その後、表の中の別のセルを押す
    const c = await page.locator('.ssg-body-row[data-row-key="r3"] [data-ssg-col-key="name"]').first().boundingBox();
    await page.mouse.click(c.x + 20, c.y + 10); await page.waitForTimeout(300);
    console.log('   then click r3:', JSON.stringify(await st()));
    await browser.close();
  }
})();
