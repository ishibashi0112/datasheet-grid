// 検索の印と現在の印の見分け(通常 / forced-colors)
const { open, shot } = require('./lib.cjs');
(async () => {
  for (const forced of ['none', 'active']) {
    const { browser, page } = await open({ query: '/?fail=0', forcedColors: forced, dsf: 2 });
    await page.locator('.ssg-body-cell').first().click();
    await page.keyboard.press('Control+f');
    await page.keyboard.type('手続き');
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const st = await page.evaluate(() => {
      const s = (el) => el ? (({ backgroundColor, color, outlineStyle, outlineColor, outlineWidth, textDecorationLine, borderStyle, boxShadow, fontWeight }) => ({ backgroundColor, color, outlineStyle, outlineColor, outlineWidth, textDecorationLine, borderStyle, boxShadow, fontWeight }))(getComputedStyle(el)) : null;
      return { mark: s(document.querySelector('.ssg-find-mark:not(.ssg-find-mark--current)')), current: s(document.querySelector('.ssg-find-mark--current')) };
    });
    console.log(forced, JSON.stringify(st, null, 1));
    await shot(page, '07-marks-' + forced, { clip: { x: 0, y: 160, width: 1300, height: 300 } });
    await browser.close();
  }
})();
