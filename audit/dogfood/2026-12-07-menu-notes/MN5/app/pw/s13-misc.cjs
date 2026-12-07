const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup(process.argv[2] || '');
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  // 1. メモの画面を開いたまま別のセルを右クリック
  await L.rightClickCell(page, 'H-000004', 'staff');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('右クリックで保存?');
  await L.rightClickCell(page, 'H-000008', 'content');
  out('1 dialog', await L.noteDialog(page));
  out('1 menu', (await L.menuItems(page))?.slice(-4));
  out('1 changes', (await L.logOf(page, 'notesChange')).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.note?.text]));
  await page.keyboard.press('Escape');
  // 2. メモの画面の中の Ctrl+Z はテキストの取り消し
  await L.clickCell(page, 'H-000005', 'staff');
  await page.keyboard.type('zz');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await L.clickCell(page, 'H-000006', 'staff');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  await page.keyboard.type('abc');
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(150);
  out('2 textarea after ctrl+z', (await L.noteDialog(page))?.value, 'rows staff H5', (await L.rowsInfo(page, ['H-000005'])).pick['H-000005'].row.staff);
  await page.keyboard.type('メモ');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  // 3. メモを書いた後の Ctrl+Z はセルの編集を戻す(メモは残る)
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(300);
  out('3 after grid undo', { staffH5: (await L.rowsInfo(page, ['H-000005'])).pick['H-000005'].row.staff, noteH6: (await L.notes(page)).find((n) => n.rowKey === 'H-000006')?.text ?? null });
  // 4. 内容を消すでメモは残る / 切り取り→貼り付けでメモは動かない
  await L.rightClickCell(page, 'H-000002', 'staff');
  await L.chooseMenu(page, '内容を消す');
  await page.waitForTimeout(200);
  out('4 note after clear', (await L.notes(page)).find((n) => n.rowKey === 'H-000002')?.text ?? null, await page.locator(L.cellSel('H-000002', 'staff')).getAttribute('class'));
  await page.keyboard.press('Control+Z');
  await L.clickCell(page, 'H-000002', 'staff');
  await page.keyboard.press('Control+X');
  await L.clickCell(page, 'H-000011', 'staff');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(300);
  out('4 note after cut-paste', (await L.notes(page)).filter((n) => n.columnKey === 'staff').map((n) => n.rowKey));
  await page.keyboard.press('Control+Z');
  // 5. 編集中に Shift+F2
  await L.clickCell(page, 'H-000007', 'staff');
  await page.keyboard.press('F2');
  await page.waitForTimeout(150);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  out('5 shift+f2 while editing', { dialog: !!(await L.noteDialog(page)), focus: await L.activeInfo(page) });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  // 6. メニューの「メモを追加」をキーで(Shift+F10 → 頭からたどる)
  await L.clickCell(page, 'H-000009', 'staff');
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  let guard = 0;
  while (!((await L.activeInfo(page)).text || '').startsWith('メモを') && guard++ < 20) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out('6 dialog via keys', (await L.noteDialog(page))?.label);
  await page.keyboard.press('Escape');
  out('6 focus back', await L.activeInfo(page));
  console.log('LOGS', logs.filter((l) => /^\[(warning|error)\]|pageerror/.test(l)).map((l) => l.slice(0, 160)).join('\n'));
  await browser.close();
})();
