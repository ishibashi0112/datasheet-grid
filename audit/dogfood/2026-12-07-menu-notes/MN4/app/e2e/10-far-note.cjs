const { open, cellCenter, waitLoaded } = require('./lib.cjs');
const dialog = (page) => page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { label: d.getAttribute('aria-label'), text: d.querySelector('textarea')?.value, box: d.getBoundingClientRect().toJSON() } : null; });
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // ボタンで遠くの行(90,000)のメモを開く
  await page.click('[data-testid="open-note"]');
  await page.waitForTimeout(3000);
  console.log('1 ボタン:', JSON.stringify(await dialog(page)), ' actions:', await page.evaluate(() => window.__app.actionLog));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/10-far-note.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('   Esc 後 focus:', await page.evaluate(() => document.activeElement?.className), 'active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  // 読み込んだ行なら直接 openCellNote できる
  const r = await page.evaluate(() => { const g = window.__app.gridRef.current; return g.openCellNote(g.getViewRowIndex(90001), g.getColIndex('memo')); });
  await page.waitForTimeout(500);
  console.log('2 読み込み済みの 90001 memo を openCellNote:', r, JSON.stringify(await dialog(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/10-far-note-memo.png' });
  await page.keyboard.press('Escape');
  // 範囲外・合成列
  console.log('3 範囲外:', await page.evaluate(() => window.__app.gridRef.current.openCellNote(100000, 1)), ' 行番号の列? col -1:', await page.evaluate(() => window.__app.gridRef.current.openCellNote(89999, -1)));
  // 未ロードの行(先頭へ戻って遠くを指す)
  await page.evaluate(() => window.__app.gridRef.current.scrollToTop());
  await page.waitForTimeout(1500);
  console.log('4 未ロードの行 50000:', await page.evaluate(() => window.__app.gridRef.current.openCellNote(50000, 1)), ' rowKey(50000):', await page.evaluate(() => window.__app.gridRef.current.getRowKey(50000)));
  // アクティブセルが無いときの引数なし
  await page.evaluate(() => window.__app.gridRef.current.setActiveCell(null));
  console.log('5 引数なし(アクティブセル無し):', await page.evaluate(() => window.__app.gridRef.current.openCellNote()));
  // 開いている間にもう一度 openCellNote(別のセル)
  await page.evaluate(() => window.__app.gridRef.current.openCellNote(0, 1));
  await page.waitForTimeout(300);
  await page.keyboard.type('first');
  const r2 = await page.evaluate(() => window.__app.gridRef.current.openCellNote(1, 2));
  await page.waitForTimeout(300);
  console.log('6 開いている間に別のセル:', r2, JSON.stringify(await dialog(page)), ' notes 1/name:', await page.evaluate(() => window.__app.getNotes().find((n) => n.rowKey === 1 && n.columnKey === 'name')?.text ?? null));
  await page.keyboard.press('Escape');
  // 編集中
  const c = await cellCenter(page, 3, 'name');
  await page.mouse.dblclick(c.x, c.y);
  await page.waitForTimeout(200);
  console.log('7 編集中:', await page.evaluate(() => window.__app.gridRef.current.openCellNote(2, 1)));
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
