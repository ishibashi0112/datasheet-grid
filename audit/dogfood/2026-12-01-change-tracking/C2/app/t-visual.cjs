const { open, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page, logs } = await open(BASE + '?auto=0&fail=0&group=1', { dpr: 2, colorScheme: scheme });
    const edit = async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
    await edit('TK1-P010000', 'countQty', '200');
    await edit('TK1-P010001', 'countQty', '100');
    await edit('TK1-P010001', 'location', 'Z');
    await (await cell(page, 'TK1-P010002', 'checked')).click();
    await page.keyboard.press('Space');
    // 選択範囲を未保存のセルに重ねる
    await (await cell(page, 'TK1-P010000', 'location')).click();
    await (await cell(page, 'TK1-P010001', 'diff')).click({ modifiers: ['Shift'] });
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: SHOTS + `visual-${scheme}.png`, clip: { x: 0, y: 130, width: 1000, height: 200 } });
    // アクティブセル = 未保存のセル
    await (await cell(page, 'TK1-P010000', 'countQty')).click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: SHOTS + `visual-active-${scheme}.png`, clip: { x: 600, y: 230, width: 400, height: 100 } });
    console.log(scheme, logs.join('\n'));
    await browser.close();
  }
})();
