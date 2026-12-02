// R2: 下端までスクロールした表で、入力行の下書きを「外を押す / 別の行を押す」で行にすると、入力行が合計行の裏(または表の下端の外)に隠れる
const { openMin, activeMin, cnt } = require('./min-lib.cjs');
const path = require('path');
(async () => {
  for (const total of ['1', '0']) {
    const { browser, page } = await openMin('n=30&total=' + total);
    const p = (...a) => console.log('total=' + total, ...a);
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(300);
    await page.keyboard.type('X-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
    const geo = () => page.evaluate(() => {
      const nr = document.querySelector('.ssg-body-row--new').getBoundingClientRect();
      const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
      const tr = document.querySelector('.ssg-total-row');
      return { newRowTop: Math.round(nr.top), newRowBottom: Math.round(nr.bottom), scrollBottom: Math.round(sc.bottom), totalTop: tr ? Math.round(tr.getBoundingClientRect().top) : null };
    });
    p('draft', JSON.stringify(await geo()));
    await page.click('[data-testid=outside]'); await page.waitForTimeout(400);
    p('after outside click: rows', await cnt(page), JSON.stringify(await geo()));
    await page.screenshot({ path: path.resolve(__dirname, `../../shots/r2-total${total}.png`) });
    await browser.close();
  }
})();
