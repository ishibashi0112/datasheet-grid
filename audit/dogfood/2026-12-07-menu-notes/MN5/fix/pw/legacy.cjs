// 1.17.0 の書き方の表を同じ操作で記録する(公開版と候補で比べる)
const L = require('./lib.cjs');
(async () => {
  const tag = process.argv[2];
  const { browser, page, logs } = await L.setup('');
  const rec = [];
  const out = (k, v) => rec.push(k + ' ' + JSON.stringify(v));
  const menuHtml = () => page.evaluate(() => document.querySelector('.ssg-menu-panel')?.outerHTML.replace(/top: [\d.]+px; left: [\d.]+px/, 'POS') ?? null);
  const menuRect = () => page.evaluate(() => { const r = document.querySelector('.ssg-menu-panel')?.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null; });
  await L.rightClickCell(page, 'H-000005', 'staff');
  out('1 items', await L.menuItems(page));
  out('1 html', await menuHtml());
  out('1 rect', await menuRect());
  out('1 focus', await L.activeInfo(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/cmp/legacy-${tag}-menu.png` });
  const nav = [];
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'ArrowUp']) { await page.keyboard.press(k); nav.push((await L.activeInfo(page)).text); }
  out('1 nav', nav);
  await page.keyboard.press('Escape');
  out('1 after esc', await L.activeInfo(page));
  await L.clickCell(page, 'H-000008', 'checker');
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  out('2 shift+f10 rect', await menuRect());
  out('2 cell', await L.cellBox(page, 'H-000008', 'checker', { check: false }));
  out('2 focus', await L.activeInfo(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/cmp/legacy-${tag}-shiftf10.png` });
  await page.keyboard.press('Escape');
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(200);
  out('2 contextmenu key', (await L.menuItems(page))?.length);
  await page.keyboard.press('Escape');
  // 編集 → 取り消しの項目
  await page.keyboard.type('xyz');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await L.rightClickCell(page, 'H-000008', 'checker');
  out('3 items with revert', await L.menuItems(page));
  await L.chooseMenu(page, 'このセルの変更を取り消す');
  out('3 after revert', (await L.rowsInfo(page, ['H-000008'])).pick['H-000008'].row.checker);
  // 自分の項目で行を削除
  await L.rightClickCell(page, 'H-000004', 'content');
  await L.chooseMenu(page, 'この行を削除');
  await page.waitForTimeout(300);
  out('4 after delete', (await L.rowsInfo(page)).head.slice(0, 6));
  // キーのコピー / 切り取り / 貼り付け / Delete
  await L.clickCell(page, 'H-000005', 'staff');
  await L.clickCell(page, 'H-000006', 'category', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(150);
  out('5 copy', await L.readClipboard(page));
  await page.keyboard.press('Control+X');
  await page.waitForTimeout(150);
  await L.clickCell(page, 'H-000010', 'staff');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(300);
  out('5 after cut-paste', ['H-000005', 'H-000006', 'H-000010', 'H-000011'].map((k) => null));
  const r = await L.rowsInfo(page, ['H-000005', 'H-000006', 'H-000010', 'H-000011']);
  out('5 rows', Object.fromEntries(Object.entries(r.pick).map(([k, v]) => [k, v && `${v.row.staff}|${v.row.category}`])));
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  out('5 after delete key', (await L.rowsInfo(page, ['H-000010'])).pick['H-000010'].row.staff);
  await page.keyboard.press('Control+Z');
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(300);
  const r2 = await L.rowsInfo(page, ['H-000005', 'H-000006', 'H-000010', 'H-000011']);
  out('5 after 2 undo', Object.fromEntries(Object.entries(r2.pick).map(([k, v]) => [k, v && `${v.row.staff}|${v.row.category}`])));
  // 列の cellNote のツールチップと説明
  const b = await L.cellBox(page, 'H-000013', 'count');
  await page.mouse.move(b.x + 20, b.y + 18, { steps: 3 });
  await page.waitForTimeout(1100);
  out('6 tooltip', await page.evaluate(() => document.querySelector('.ssg-tooltip--visible')?.innerText ?? null));
  out('6 desc', await page.locator(L.cellSel('H-000013', 'count')).getAttribute('aria-description'));
  out('6 cell class', await page.locator(L.cellSel('H-000013', 'count')).getAttribute('class'));
  // Shift+F2(新しいキー)が何もしないこと
  await L.clickCell(page, 'H-000013', 'count');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  out('7 shift+f2 dialog', await L.noteDialog(page));
  out('7 shift+f2 focus', await L.activeInfo(page));
  out('7 editing?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input')));
  out('LOGS', logs.filter((l) => /^\[(warning|error)\]|pageerror/.test(l)).map((l) => l.slice(0, 160)));
  require('fs').writeFileSync(`/tmp/dogfood-mn/MN5/cmp/legacy-${tag}.txt`, rec.join('\n'));
  await browser.close();
})();
