const { open, cellCenter, waitLoaded } = require('./lib.cjs');
const dlg = (page) => page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), r: Math.round(r.right), b: Math.round(r.bottom), text: d.querySelector('textarea').value }; });
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // 固定列(顧客番号)
  let c = await cellCenter(page, 5, 'code');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('1 固定列 cell', JSON.stringify({ r: Math.round(c.right), t: Math.round(c.top) }), 'dialog', JSON.stringify(await dlg(page)));
  await page.keyboard.press('Escape');
  // 下の方の行
  c = await cellCenter(page, 17, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('2 下の行 cell', JSON.stringify({ r: Math.round(c.right), t: Math.round(c.top), b: Math.round(c.bottom) }), 'dialog', JSON.stringify(await dlg(page)), 'viewport h 900');
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/21-bottom.png' });
  // 書き換えて表をホイールで流す → 保存して閉じる
  await page.keyboard.type('ホイールで保存');
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500);
  console.log('3 書き換えて表を流す: dialog', JSON.stringify(await dlg(page)), ' note 17:', await page.evaluate(() => window.__app.getNotes().find((n) => n.rowKey === 17 && n.columnKey === 'name')?.text ?? null));
  // 書き換えずに流す
  await page.evaluate(() => window.__app.gridRef.current.openCellNote(12, 1));
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(400);
  console.log('4 書き換えずに流す: dialog', JSON.stringify(await dlg(page)));
  // 横に流す(shift+wheel)
  await page.evaluate(() => window.__app.gridRef.current.scrollToTop());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__app.gridRef.current.openCellNote(2, 2));
  await page.waitForTimeout(300);
  await page.keyboard.type('横');
  await page.mouse.wheel(300, 0);
  await page.waitForTimeout(400);
  console.log('5 横に流す: dialog', JSON.stringify(await dlg(page)), ' note 3/kana', await page.evaluate(() => window.__app.getNotes().find((n) => n.rowKey === 3 && n.columnKey === 'kana')?.text ?? null));
  // 狭い画面(幅 600)
  await page.setViewportSize({ width: 600, height: 700 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, 0));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.gridRef.current.openCellNote(3, 2));
  await page.waitForTimeout(400);
  console.log('6 幅 600: dialog', JSON.stringify(await dlg(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/21-narrow.png' });
  await page.keyboard.press('Escape');
  c = await cellCenter(page, 4, 'kana').catch(() => null);
  if (c) { await page.mouse.click(c.x, c.y, { button: 'right' }); await page.waitForTimeout(300); console.log('   メニュー box', JSON.stringify(await page.evaluate(() => { const m = document.querySelector('[role="menu"]'); const r = m?.getBoundingClientRect(); return r && { x: Math.round(r.x), y: Math.round(r.y), r: Math.round(r.right), b: Math.round(r.bottom) }; }))); await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/21-narrow-menu.png' }); }
  console.log(logs.join('\n'));
  await browser.close();
})();
