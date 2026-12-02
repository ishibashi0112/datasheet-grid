// R3: 入力行があると、列を丸ごと選んだときの集計に「読み込み済みの行のみ」(serverSide 向けの添え書き)が付く
const { openMin } = require('./min-lib.cjs');
(async () => {
  for (const nr of ['1', '0']) {
    const { browser, page } = await openMin('n=30&newRow=' + nr);
    const bar = () => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' '));
    // 列見出しを押して列を選ぶ
    const h = await page.locator('[role=columnheader][data-ssg-col-key="qty"] .ssg-header-label').boundingBox();
    await page.mouse.click(h.x + 5, h.y + 5); await page.waitForTimeout(500);
    console.log('newRow=' + nr, 'header click:', await bar());
    await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
    console.log('newRow=' + nr, 'Ctrl+A:', await bar());
    // セルからドラッグで最後の行まで
    const a = await page.locator('.ssg-body-row[data-row-key="r1"] [data-ssg-col-key="qty"]').boundingBox();
    await page.mouse.click(a.x + 10, a.y + 10);
    await page.keyboard.press('Control+Shift+ArrowDown'); await page.waitForTimeout(500);
    console.log('newRow=' + nr, 'Ctrl+Shift+Down:', await bar());
    await browser.close();
  }
})();
