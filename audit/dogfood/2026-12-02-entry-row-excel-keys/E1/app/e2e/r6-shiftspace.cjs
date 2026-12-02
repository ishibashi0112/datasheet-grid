// 入力行で Shift+Space → Delete / 入力行で Ctrl+Space → Delete
const { openMin, activeMin } = require('./min-lib.cjs');
(async () => {
  for (const key of ['Shift+Space', 'Control+Space', 'Control+a']) {
    const { browser, page } = await openMin('n=10');
    const p = (...a) => console.log('[' + key + ']', ...a);
    const bar = () => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' '));
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
    await page.keyboard.press(key); await page.waitForTimeout(200);
    p('after key', JSON.stringify(await activeMin(page)), await bar());
    await page.keyboard.press('Delete'); await page.waitForTimeout(300);
    p('after Delete: last data row', JSON.stringify(await page.evaluate(() => window.__min.rows().slice(-2))), 'col code of r1..r3', JSON.stringify(await page.evaluate(() => window.__min.rows().slice(0, 3).map((r) => r.code))));
    await browser.close();
  }
})();
