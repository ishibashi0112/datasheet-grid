const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const log = (...a) => console.log(...a);
  // 1. 何セルか直す
  await L.typeJa(page, 'P-00001', 'name', 'トルクレンチ M4 改');
  await L.typeInto(page, 'P-00002', 'price', '12000');
  await L.clickCellEdge(page, 'P-00003', 'active');
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  await L.typeInto(page, 'P-00004', 'stock', '400');
  let m = await L.checkMarks(page, 'after 4 edits');
  log('badge', await page.locator('[data-testid=unsaved-badge]').textContent().catch(() => null), 'save btn', await page.locator('[data-testid=save]').textContent());
  await L.shot(page, '01-four-edits', { clip: { x: 0, y: 100, width: 1500, height: 300 } });
  // ツールチップ
  const b = await L.cellBox(page, 'P-00002', 'price');
  await page.mouse.move(b.x + 10, b.y + 8);
  await page.waitForTimeout(900);
  log('tooltip', await page.locator('.ssg-tooltip').allInnerTexts());
  log('aria-description price', await page.locator('[data-row-key="P-00002"] .ssg-body-cell[data-ssg-col-key="price"]').first().getAttribute('aria-description'));
  log('aria-description active', await page.locator('[data-row-key="P-00003"] .ssg-body-cell[data-ssg-col-key="active"]').first().getAttribute('aria-description'));
  log('rowheader aria', await page.locator('[data-row-key="P-00002"] .ssg-row-header-cell').first().getAttribute('aria-description'));
  await L.shot(page, '01-tooltip', { clip: { x: b.x - 150, y: b.y - 60, width: 450, height: 160 } });
  // 2. 元の値に打ち直す
  await L.typeInto(page, 'P-00004', 'stock', '368');
  m = await L.checkMarks(page, 'after retype original stock');
  // 3. 元に戻す / やり直す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(100);
  m = await L.checkMarks(page, 'after ctrl+z (stock back to 400)');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(100);
  m = await L.checkMarks(page, 'after ctrl+z x2 (stock 368)');
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(100);
  m = await L.checkMarks(page, 'after ctrl+y (stock 400)');
  await page.locator('[data-testid=undo]').click();
  await page.waitForTimeout(100);
  m = await L.checkMarks(page, 'after undo button');
  // 4. 保存(成功)
  await L.setMode(page, 'ok', 600);
  const before = await L.changes(page);
  log('changes before save', JSON.stringify(before.rows.map((r) => [r.k, r.cols])));
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(200);
  log('saving? btn loading', await page.locator('[data-testid=save]').getAttribute('data-loading'));
  await page.waitForTimeout(900);
  m = await L.checkMarks(page, 'after save ok');
  const req = await page.evaluate(() => window.__server.requestLog.at(-1).map((r) => ({ id: r.id, cols: r.columnKeys, name: r.row.name, price: r.row.price, active: r.row.active, origActive: r.original.active, origPrice: r.original.price })));
  log('request', JSON.stringify(req));
  log('badge after', await page.locator('[data-testid=unsaved-badge]').count(), 'save text', await page.locator('[data-testid=save]').textContent());
  log('undo enabled after save?', await page.locator('[data-testid=undo]').isEnabled());
  // 保存後に Ctrl+Z
  await L.clickCell(page, 'P-00010', 'name');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  m = await L.checkMarks(page, 'after save then ctrl+z');
  log('P-00002 price now', await L.cellText(page, 'P-00002', 'price'));
  await L.shot(page, '01-after-save-undo', { clip: { x: 0, y: 100, width: 1500, height: 300 } });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
  await browser.close();
})();
