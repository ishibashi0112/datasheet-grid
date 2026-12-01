const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page, logs } = await L.open({ query: '?scheme=' + scheme, dsf: 2, colorScheme: scheme });
    await L.clickCell(page, 'P-00012', 'name'); await page.keyboard.press('Delete'); // エラー + メモ + 未保存
    await L.typeJa(page, 'P-00005', 'name', '電磁弁 L2'); // メモ + 未保存
    await L.typeInto(page, 'P-00002', 'price', '1');
    await L.typeInto(page, 'P-00003', 'price', '2');
    await L.clickCellEdge(page, 'P-00004', 'active'); await page.keyboard.press('Space');
    await L.typeInto(page, 'P-00006', 'stock', '-3'); // 在庫は integer だけ。負は通る
    // 範囲選択 P-00002..P-00003 price、アクティブセルは P-00003 price
    await L.clickCell(page, 'P-00002', 'price');
    await L.clickCell(page, 'P-00003', 'price', { shift: true });
    await page.waitForTimeout(300);
    await L.checkMarks(page, scheme);
    const a = await L.cellBox(page, 'P-00001', 'name');
    await L.shot(page, `06-${scheme}-overview`, { clip: { x: 0, y: a.y - 50, width: 1500, height: 520 } });
    const n = await L.cellBox(page, 'P-00012', 'name');
    await L.shot(page, `06-${scheme}-errnote`, { clip: { x: n.x - 4, y: n.y - 4, width: n.width + 8, height: n.height + 8 } });
    const n5 = await L.cellBox(page, 'P-00005', 'name');
    await L.shot(page, `06-${scheme}-note`, { clip: { x: n5.x - 4, y: n5.y - 4, width: n5.width + 8, height: n5.height + 8 } });
    const p = await L.cellBox(page, 'P-00002', 'price');
    await L.shot(page, `06-${scheme}-range`, { clip: { x: p.x - 60, y: p.y - 6, width: p.width + 120, height: p.height * 2 + 12 } });
    const rh = await page.locator('[data-row-key="P-00002"] .ssg-row-header-cell').first().boundingBox();
    await L.shot(page, `06-${scheme}-rowheader`, { clip: { x: rh.x, y: rh.y - 2, width: rh.width + 4, height: rh.height * 5 + 4 } });
    const bar = await page.locator('.ssg-bar-chip--unsaved').boundingBox();
    await L.shot(page, `06-${scheme}-bar`, { clip: { x: bar.x - 300, y: bar.y - 6, width: 700, height: bar.height + 12 } });
    log(scheme, 'token', await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-unsaved-indicator')), 'accent', await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-accent')), 'mark bg', await page.evaluate(() => { const m = document.querySelector('.ssg-unsaved-mark'); const cs = getComputedStyle(m); return [cs.backgroundColor, cs.borderColor, cs.borderTopColor, cs.width, cs.height, cs.clipPath]; }));
    console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
    await browser.close();
  }
})();
