// 比較: ふつうの行のセルを編集中(エディタが開いたまま)に外のボタンを素早く押す / 入力行の下書きでエディタが開いたまま
const { openMin } = require('./min-lib.cjs');
(async () => {
  for (const mode of ['regular-editing', 'newrow-editing', 'newrow-draft-not-editing']) {
    const { browser, page } = await openMin('n=10');
    await page.evaluate(() => { window.__seen = null; document.querySelector('[data-testid=outside]').addEventListener('click', () => { const c = window.__min.grid().getChanges(); window.__seen = { rows: window.__min.rows().length, added: c.addedCount, cells: c.cellCount, r1: window.__min.rows()[0].code }; }); });
    if (mode === 'regular-editing') {
      const c = await page.locator('.ssg-body-row[data-row-key="r1"] [data-ssg-col-key="code"]').first().boundingBox();
      await page.mouse.click(c.x + 20, c.y + 10);
      await page.keyboard.type('EDITED');
    } else {
      await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
      await page.keyboard.type('X-1');
      if (mode === 'newrow-draft-not-editing') { await page.keyboard.press('Tab'); }
    }
    await page.waitForTimeout(200);
    const b = await page.locator('[data-testid=outside]').boundingBox();
    await page.mouse.click(b.x + 10, b.y + 5); // down と up の間 0ms
    await page.waitForTimeout(300);
    console.log(mode, '→ click handler saw', JSON.stringify(await page.evaluate(() => window.__seen)), 'final rows', await page.evaluate(() => window.__min.rows().length));
    await browser.close();
  }
})();
