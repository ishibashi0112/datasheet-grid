const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '', dsf: 2 });
  const menu = async () => page.locator('.ssg-menu-panel [role=menuitem]').allInnerTexts();
  // 直す: P-00002 の name/price/stock、P-00003 の price、P-00004 の stock
  await L.typeJa(page, 'P-00002', 'name', '');
  await L.typeInto(page, 'P-00002', 'price', '1');
  await L.typeInto(page, 'P-00002', 'stock', '2');
  await L.typeInto(page, 'P-00003', 'price', '3');
  await L.typeInto(page, 'P-00004', 'stock', '4');
  await L.checkMarks(page, 'edited');
  // 重なりの見た目(アクティブでない状態)
  await L.clickCell(page, 'P-00008', 'category');
  const nb = await L.cellBox(page, 'P-00002', 'name');
  await L.shot(page, '05-overlap-2x', { clip: { x: nb.x - 10, y: nb.y - 40, width: 320, height: 120 } });
  // a) 未保存でないセルを右クリック
  await L.clickCell(page, 'P-00006', 'price', { button: 'right' }); await page.waitForTimeout(200);
  log('a) menu on clean cell', await menu());
  await page.keyboard.press('Escape');
  // b) 未保存のセル
  await L.clickCell(page, 'P-00002', 'price', { button: 'right' }); await page.waitForTimeout(200);
  log('b) menu on unsaved cell', await menu());
  await L.shot(page, '05-menu-cell', { clip: { x: 700, y: 180, width: 600, height: 300 } });
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: 'このセルの変更を取り消す' }).click(); await page.waitForTimeout(150);
  await L.checkMarks(page, 'b) after revert cell');
  log('P-00002 price', await L.cellText(page, 'P-00002', 'price'));
  // c) 未保存の行の未保存でないセル
  await L.clickCell(page, 'P-00002', 'category', { button: 'right' }); await page.waitForTimeout(200);
  log('c) menu on clean cell in unsaved row', await menu());
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: 'この行の変更を取り消す' }).click(); await page.waitForTimeout(150);
  await L.checkMarks(page, 'c) after revert row');
  // d) undo the revert
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  await L.checkMarks(page, 'd) undo revert row');
  // e) 選択範囲: price..stock × P-00002..P-00004 を選び、範囲内を右クリック
  await L.clickCell(page, 'P-00002', 'price');
  await L.clickCell(page, 'P-00004', 'stock', { shift: true });
  await L.clickCell(page, 'P-00003', 'stock', { button: 'right' }); await page.waitForTimeout(200);
  log('e) menu in range', await menu());
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: '選択範囲' }).click(); await page.waitForTimeout(150);
  await L.checkMarks(page, 'e) after revert range');
  log('e) remaining', (await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  // f) 範囲を選んで範囲の外を右クリック
  await L.clickCell(page, 'P-00002', 'price');
  await L.clickCell(page, 'P-00003', 'price', { shift: true });
  await L.clickCell(page, 'P-00004', 'stock', { button: 'right' }); await page.waitForTimeout(200);
  log('f) menu outside range', await menu());
  await page.keyboard.press('Escape');
  // g) 行番号の右クリック
  const rh = page.locator('[data-row-key="P-00002"] .ssg-row-header-cell').first();
  const rb = await rh.boundingBox();
  await page.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2, { button: 'right' }); await page.waitForTimeout(200);
  log('g) menu on row header', await menu());
  await page.keyboard.press('Escape');
  // h) 行を選んで(行番号のドラッグ)行番号を右クリック
  const rb4 = await page.locator('[data-row-key="P-00004"] .ssg-row-header-cell').first().boundingBox();
  await page.mouse.move(rb.x + 20, rb.y + 10); await page.mouse.down(); await page.mouse.move(rb4.x + 20, rb4.y + 10, { steps: 5 }); await page.mouse.up();
  await page.mouse.click(rb4.x + 20, rb4.y + 10, { button: 'right' }); await page.waitForTimeout(200);
  log('h) menu on row header with rows selected', await menu());
  await page.keyboard.press('Escape');
  // i) Shift+F10 on active unsaved cell
  await L.clickCell(page, 'P-00004', 'stock');
  await page.keyboard.press('Shift+F10'); await page.waitForTimeout(200);
  log('i) Shift+F10 menu', await menu(), 'focused', await page.evaluate(() => document.activeElement?.textContent));
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await L.checkMarks(page, 'i) after Shift+F10 Enter');
  // j) own item: 在庫を 0 にする(applyRows)
  await L.clickCell(page, 'P-00007', 'stock', { button: 'right' }); await page.waitForTimeout(200);
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: '在庫を 0' }).click(); await page.waitForTimeout(150);
  await L.checkMarks(page, 'j) after applyRows stock 0');
  log('j)', (await L.changes(page)).rows.map((r) => [r.k, r.cols]), 'undo?', await page.locator('[data-testid=undo]').isEnabled());
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
