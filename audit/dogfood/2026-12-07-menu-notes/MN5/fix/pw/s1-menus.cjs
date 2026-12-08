// メニューの中身: 範囲の中 / 外 / 行番号 / キーで開く / メニューの中のキー
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page, logs } = await L.setup(q);
  const out = (k, v) => console.log(k, JSON.stringify(v));
  // 1. 選択なしでセル
  await L.rightClickCell(page, 'H-000005', 'staff');
  out('1 no-selection cell', await L.menuItems(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out('1 after Esc menu', await L.menuItems(page));
  out('1 after Esc focus', await L.activeInfo(page));
  // 2. 範囲 rows 5-7 x staff..category
  await L.dragCells(page, ['H-000005', 'staff'], ['H-000007', 'category']);
  out('2 selection', (await L.state(page)).selection ?? null);
  out('2 sel via handle', await page.evaluate(() => window.__mn5.grid.getSelection?.()));
  await L.rightClickCell(page, 'H-000006', 'store');
  out('2 inside range (store col)', await L.menuItems(page));
  await page.keyboard.press('Escape');
  await L.rightClickCell(page, 'H-000006', 'category');
  out('2 inside range', await L.menuItems(page));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s1-inside.png' });
  await page.keyboard.press('Escape');
  await L.rightClickCell(page, 'H-000010', 'content');
  out('3 outside range', await L.menuItems(page));
  await page.keyboard.press('Escape');
  // 4. 行番号
  await L.rightClickRowHeader(page, 'H-000006');
  out('4 rowheader inside', await L.menuItems(page));
  await page.keyboard.press('Escape');
  await L.rightClickRowHeader(page, 'H-000012');
  out('4 rowheader outside', await L.menuItems(page));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s1-rowheader.png' });
  await page.keyboard.press('Escape');
  // 5. メモのあるセル / 読み取り専用のメモ / 列の cellNote
  await L.rightClickCell(page, 'H-000002', 'staff');
  out('5 note cell', await L.menuItems(page));
  await page.keyboard.press('Escape');
  await L.rightClickCell(page, 'H-000003', 'status');
  out('5 readonly note cell', await L.menuItems(page));
  await page.keyboard.press('Escape');
  await L.rightClickCell(page, 'H-000013', 'count');
  out('5 column cellNote cell', await L.menuItems(page));
  await page.keyboard.press('Escape');
  await L.rightClickCell(page, 'H-000004', 'remarks').catch(() => {});
  // 6. キーで開く
  await L.clickCell(page, 'H-000008', 'checker');
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  out('6 shift+f10 items', await L.menuItems(page));
  out('6 focus', await L.activeInfo(page));
  const pos = await page.evaluate(() => { const r = document.querySelector('.ssg-menu-panel').getBoundingClientRect(); return { x: r.x, y: r.y }; });
  out('6 menu pos', pos);
  out('6 cell box', await L.cellBox(page, 'H-000008', 'checker'));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s1-shiftf10.png' });
  const seq = [];
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(80);
    seq.push(k + '=>' + (await L.activeInfo(page))?.text);
  }
  out('6 key nav', seq);
  // 頭文字
  for (const k of ['k', 'm', 'n']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(80);
    seq.push(k + '=>' + (await L.activeInfo(page))?.text);
  }
  out('6 typeahead', seq.slice(-3));
  out('6 menu still open', (await L.menuItems(page)) !== null);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out('6 after esc focus', await L.activeInfo(page));
  out('6 active cell', (await page.evaluate(() => window.__mn5.grid.getActiveCell?.())) ?? null);
  // ContextMenu キー
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(300);
  out('7 ContextMenu key', await L.menuItems(page));
  // Tab で閉じる
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  out('7 after Tab menu', await L.menuItems(page));
  out('7 after Tab focus', await L.activeInfo(page));
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
