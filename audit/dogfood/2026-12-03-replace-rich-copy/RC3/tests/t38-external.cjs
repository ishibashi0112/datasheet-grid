// 対照: エディタを開いたまま、外から(applyRows)そのセルの値を変える → 何も変えずに Enter
const L = require('./lib.cjs');
(async () => {
  for (const url of ['http://localhost:5663/v1110/index.html?rows=2000', 'http://localhost:5663/?rows=2000']) {
    const { browser, page, logs } = await L.open(url);
    await page.locator('[data-row-key="5"] [data-ssg-col-key="maker"]').first().dblclick();
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__rc3.handle().applyRows((rows) => rows.map((r) => (r.id === 5 ? { ...r, maker: '外から変えた' } : r))));
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => ({ editor: document.querySelector('.ssg-cell-editor-input')?.value ?? null, row5: window.__rc3.rows()[4].maker }));
    await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    console.log(url.includes('v1110') ? '1.11.0' : '候補', JSON.stringify(before), '→ after Enter row5 =', await page.evaluate(() => window.__rc3.rows()[4].maker));
    await browser.close();
  }
})();
