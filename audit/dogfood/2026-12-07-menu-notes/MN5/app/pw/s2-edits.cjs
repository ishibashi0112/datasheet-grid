// 項目の効き方: コピー / 切り取り → 貼り付け / 行の挿入と削除 / 内容を消す / Ctrl+Z
const L = require('./lib.cjs');
const PICK = ['H-000002', 'H-000004', 'H-000005', 'H-000006', 'H-000007', 'H-000008', 'H-000012', 'H-000013', 'H-000014', 'H-000015'];
const brief = (info) => {
  const o = { length: info.length, head: info.head.join(' ') };
  for (const [id, v] of Object.entries(info.pick)) o[id] = v ? `${v.index}:${v.row.staff}|${v.row.category}|${v.row.content}` : null;
  return o;
};
(async () => {
  const q = process.argv[2] || '';
  const { browser, page, logs } = await L.setup(q);
  const results = {};
  const snap = async (label) => {
    logs.push('--- STEP ' + label);
    const info = await L.rowsInfo(page, PICK);
    results[label] = brief(info);
    console.log('==', label, JSON.stringify(results[label]));
  };
  const select = async (a, b) => {
    await L.clickCell(page, a[0], a[1]);
    await L.clickCell(page, b[0], b[1], { modifiers: ['Shift'] });
    await page.waitForTimeout(100);
  };
  await snap('0 initial');
  // 1. コピー
  await select(['H-000005', 'staff'], ['H-000007', 'category']);
  await L.rightClickCell(page, 'H-000006', 'staff');
  await L.chooseMenu(page, 'コピー');
  console.log('1 clipboard', JSON.stringify(await L.readClipboard(page)));
  console.log('1 focus after menu', JSON.stringify(await L.activeInfo(page)));
  // 2. メニューで切り取り → キーで貼り付け
  await L.rightClickCell(page, 'H-000006', 'staff');
  await L.chooseMenu(page, '切り取り');
  console.log('2 clipboard after cut', JSON.stringify(await L.readClipboard(page)));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s2-cut-${q.replace(/\W/g, '') || 'signal'}.png` });
  await L.clickCell(page, 'H-000012', 'staff');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  await snap('2 cut(menu)->paste(key)');
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  await snap('2 undo');
  // 3. キーで切り取り → メニューで貼り付け
  await L.clickCell(page, 'H-000008', 'content');
  await page.keyboard.press('Control+X');
  await page.waitForTimeout(200);
  await L.rightClickCell(page, 'H-000015', 'content');
  await L.chooseMenu(page, '貼り付け');
  await page.waitForTimeout(500);
  await snap('3 cut(key)->paste(menu)');
  console.log('3 toasts/hint', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((e) => e.textContent).filter(Boolean))));
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  await snap('3 undo');
  // 4. 上に 3 行を挿入
  await select(['H-000005', 'staff'], ['H-000007', 'category']);
  await L.rightClickCell(page, 'H-000006', 'category');
  await L.chooseMenu(page, '上に 3 行を挿入');
  await page.waitForTimeout(300);
  await snap('4 insert above 3');
  console.log('4 ids around', JSON.stringify(await L.idsAround(page, 4, 2, 6)));
  console.log('4 active', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getActiveCell())), JSON.stringify(await page.evaluate(() => window.__mn5.grid.getSelection())));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s2-insert-${q.replace(/\W/g, '') || 'signal'}.png` });
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  await snap('4 undo');
  // 5. 下に 3 行を挿入
  await select(['H-000005', 'staff'], ['H-000007', 'category']);
  await L.rightClickCell(page, 'H-000006', 'category');
  await L.chooseMenu(page, '下に 3 行を挿入');
  await page.waitForTimeout(300);
  console.log('5 ids around', JSON.stringify(await L.idsAround(page, 4, 1, 8)));
  console.log('5 active', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getActiveCell())));
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  await snap('5 undo');
  // 6. 行を削除(メモのある行 2 を含む 2..4 を行番号から)
  await select(['H-000002', 'staff'], ['H-000004', 'staff']);
  await L.rightClickRowHeader(page, 'H-000003');
  console.log('6 menu', JSON.stringify(await L.menuItems(page)));
  await L.chooseMenu(page, '3 行を削除');
  await page.waitForTimeout(300);
  await snap('6 delete 3');
  console.log('6 notes count', (await L.notes(page)).length, 'mark on H-000002?', await page.locator(L.cellSel('H-000002', 'staff')).count());
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  await snap('6 undo');
  console.log('6 has-note class back', await page.locator(L.cellSel('H-000002', 'staff')).getAttribute('class'));
  // 7. 内容を消す
  await select(['H-000005', 'staff'], ['H-000007', 'content']);
  await L.rightClickCell(page, 'H-000005', 'content');
  await L.chooseMenu(page, '内容を消す');
  await page.waitForTimeout(300);
  await snap('7 clear');
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  await snap('7 undo');
  // 8. やり直す
  await page.keyboard.press('Control+Y');
  await page.waitForTimeout(400);
  await snap('8 redo clear');
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(300);
  console.log('rowsChange count', (await L.logOf(page, 'rowsChange')).length);
  console.log('LOGS\n' + logs.join('\n'));
  require('fs').writeFileSync(`/tmp/dogfood-mn/MN5/s2-${q.replace(/\W/g, '') || 'signal'}.json`, JSON.stringify(results, null, 1));
  await browser.close();
})();
