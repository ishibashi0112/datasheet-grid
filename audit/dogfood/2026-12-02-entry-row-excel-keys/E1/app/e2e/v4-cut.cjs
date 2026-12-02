const L = require('./lib.cjs');
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page } = await L.open({ dsf: 2 });
    if (scheme === 'dark') { await page.click('[data-testid=toggle-scheme]'); await page.waitForTimeout(300); }
    await L.clickCell(page, 'o-3', 'productCode'); await L.clickCell(page, 'o-5', 'qty', { modifiers: ['Shift'] });
    await page.keyboard.press('Control+x'); await page.waitForTimeout(400);
    const g = await page.locator('.ssg-root').boundingBox();
    await L.shot(page, `v-${scheme}-cut`, { x: g.x, y: g.y + 40, width: 1000, height: 260 });
    // 入力行へ移って貼る直前(入力行のアクティブセル + 点線)
    await page.click('[data-testid=add]'); await page.waitForTimeout(400);
    await L.shot(page, `v-${scheme}-newrow-active`, { x: g.x, y: g.y + g.height - 200, width: 1000, height: 200 });
    // 下書き(ダーク)
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.type('ABC'); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    await L.shot(page, `v-${scheme}-draft2`, { x: g.x, y: g.y + g.height - 200, width: 1000, height: 200 });
    await browser.close();
  }
})();
