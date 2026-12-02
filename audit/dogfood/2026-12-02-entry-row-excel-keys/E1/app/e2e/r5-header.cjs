// 列見出しを押したときのアクティブセルの行(入力行にいるとき / データの行にいるとき)
const { openMin, activeMin } = require('./min-lib.cjs');
(async () => {
  for (const nr of ['1', '0']) {
    const { browser, page } = await openMin('n=10&newRow=' + nr);
    const p = (...a) => console.log('newRow=' + nr, ...a);
    const bar = () => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' '));
    const clickHeader = async (k) => { const h = await page.locator(`[role=columnheader][data-ssg-col-key="${k}"] .ssg-header-label`).boundingBox(); await page.mouse.click(h.x + 5, h.y + 5); await page.waitForTimeout(200); };
    const b = await page.locator('.ssg-body-row[data-row-key="r5"] [data-ssg-col-key="code"]').first().boundingBox();
    await page.mouse.click(b.x + 10, b.y + 10);
    await clickHeader('name');
    p('from r5 → header name:', JSON.stringify(await activeMin(page)), await bar());
    if (nr === '1') {
      await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
      p('at new row', JSON.stringify(await activeMin(page)));
      await clickHeader('name');
      p('from newRow → header name:', JSON.stringify(await activeMin(page)), await bar());
      await page.keyboard.type('zz'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
      p('typed zz Enter → rows', await page.evaluate(() => window.__min.rows().length), JSON.stringify(await page.evaluate(() => window.__min.rows().slice(-1))), 'r1.name', await page.evaluate(() => window.__min.rows()[0].name));
      // Ctrl+Space も
      await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
      await page.keyboard.press('Control+Space'); await page.waitForTimeout(200);
      p('from newRow → Ctrl+Space:', JSON.stringify(await activeMin(page)), await bar());
      await page.keyboard.press('Shift+Space'); await page.waitForTimeout(200);
      p('from newRow → Shift+Space:', JSON.stringify(await activeMin(page)), await bar());
    }
    await browser.close();
  }
})();
