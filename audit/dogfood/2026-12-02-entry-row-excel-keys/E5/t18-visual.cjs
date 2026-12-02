// 見た目: 入力行(空 / 下書き)・足した行の線・未保存の点・エディタの位置。ライトとダーク、2 倍
const { open } = require('./lib.cjs');
const { addLine, cell } = require('./flowlib.cjs');
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page, logs } = await open('?rows=30', { dsf: 2, colorScheme: scheme, width: 1100, height: 700 });
    await addLine(page, 'n-001', '足した明細', 2);
    await (await cell(page, 'L-000029', 'qty')).click(); await page.keyboard.type('5'); await page.keyboard.press('Enter');
    await page.click('#btn-add'); await page.keyboard.type('draft-x'); await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); await page.keyboard.insertText('編集中の品名');
    await page.waitForTimeout(300);
    const box = await page.locator('.ssg-root').boundingBox();
    await page.screenshot({ path: `shots/t18-${scheme}-draft-editing.png`, clip: { x: box.x, y: box.y + box.height - 260, width: 760, height: 260 } });
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await page.screenshot({ path: `shots/t18-${scheme}-empty.png`, clip: { x: box.x, y: box.y + box.height - 260, width: 760, height: 260 } });
    const colors = await page.evaluate(() => {
      const nr = document.querySelector('.ssg-body-row--new[data-pane=center] .ssg-body-cell');
      const hdr = document.querySelector('.ssg-row-header-cell--new');
      const ph = document.querySelector('.ssg-new-row-placeholder');
      const added = document.querySelector('.ssg-row-header-cell--added');
      const cs = (e, p) => e && getComputedStyle(e)[p];
      return { newCellBg: cs(nr, 'backgroundColor'), hdrColor: cs(hdr, 'color'), phColor: cs(ph, 'color'), addedBefore: added && getComputedStyle(added, '::before').backgroundColor, addedBoxShadow: cs(added, 'boxShadow') };
    });
    console.log(scheme, JSON.stringify(colors));
    if (logs.length) console.log(logs.join('\n'));
    await browser.close();
  }
})();
