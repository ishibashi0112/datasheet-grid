// メモ: 開く・書く(改行・長文・日本語の変換)・保存(Ctrl+Enter / 外を押す / 表を流す)・やめる・消す・見るだけ
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const tag = q.replace(/\W/g, '') || 'signal';
  const { browser, page, logs } = await L.setup(q);
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  let mark = await L.logLen(page);
  const changes = async () => { const l = await L.logOf(page, 'notesChange', mark); mark = await L.logLen(page); return l.map((e) => ({ change: e.detail.change, nextLen: e.detail.next.length })); };
  const tooltipOf = async (rowKey, colKey) => {
    await page.mouse.move(5, 5);
    await page.waitForTimeout(200);
    const b = await L.cellBox(page, rowKey, colKey);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
    await page.waitForTimeout(1100);
    const t = await page.evaluate(() => document.querySelector('.ssg-tooltip--visible')?.innerText ?? null);
    await page.mouse.move(5, 5);
    return t;
  };
  const hasNote = async (rowKey, colKey) => ((await page.locator(L.cellSel(rowKey, colKey)).getAttribute('class')) || '').includes('has-note');
  // 1. メニューでメモを追加 → 日本語の変換・改行・長文 → Ctrl+Enter
  await L.rightClickCell(page, 'H-000005', 'staff');
  await L.chooseMenu(page, 'メモを追加');
  await page.waitForTimeout(300);
  out('1 dialog', await L.noteDialog(page));
  out('1 cell box', await L.cellBox(page, 'H-000005', 'staff'));
  await L.imeType(page, 'たなかさんにれんらく', '田中さんに連絡');
  // 変換中に Enter / Esc を押しても閉じないこと
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'すみ', selectionStart: 2, selectionEnd: 2 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  out('1 after Esc while composing', await L.noteDialog(page));
  await cdp.send('Input.insertText', { text: '済み' });
  await cdp.detach();
  await page.keyboard.press('Enter');
  await page.keyboard.type('2 行目: 長い文 ' + 'あいうえおかきくけこ'.repeat(12));
  out('1 value before save', (await L.noteDialog(page))?.value);
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s3-note-typing-${tag}.png` });
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  out('1 dialog after save', await L.noteDialog(page));
  out('1 changes', await changes());
  out('1 hasNote', await hasNote('H-000005', 'staff'));
  out('1 focus', await L.activeInfo(page));
  out('1 active cell', await page.evaluate(() => window.__mn5.grid.getActiveCell()));
  out('1 tooltip', await tooltipOf('H-000005', 'staff'));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s3-note-saved-${tag}.png` });
  // 2. Shift+F2 → Esc でやめる
  await L.clickCell(page, 'H-000005', 'staff');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  out('2 shift+f2 dialog', await L.noteDialog(page));
  await page.keyboard.type('ここは保存しない');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out('2 after Esc dialog', await L.noteDialog(page));
  out('2 changes', await changes());
  out('2 focus', await L.activeInfo(page));
  // 3. Shift+F2 → 直す → 外を押す(ほかのセル)で保存
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('外を押して保存');
  await L.clickCell(page, 'H-000010', 'checker');
  await page.waitForTimeout(300);
  out('3 dialog after outside click', await L.noteDialog(page));
  out('3 changes', await changes());
  out('3 active cell', await page.evaluate(() => window.__mn5.grid.getActiveCell()));
  // 4. 新しいメモを書いて表をスクロール → 保存して閉じる
  await L.rightClickCell(page, 'H-000006', 'content');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('スクロールで保存');
  const body = await L.cellBox(page, 'H-000008', 'content');
  await page.mouse.move(body.x + 10, body.y + 10);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500);
  out('4 dialog after scroll', await L.noteDialog(page));
  out('4 changes', await changes());
  await page.evaluate(() => window.__mn5.grid.scrollToTop());
  await page.waitForTimeout(300);
  // 4b. 書き換えずにスクロール → 何も呼ばない
  await L.rightClickCell(page, 'H-000007', 'content');
  await L.chooseMenu(page, 'メモを追加');
  await page.mouse.move(body.x + 10, body.y + 10);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(400);
  out('4b dialog', await L.noteDialog(page));
  out('4b changes', await changes());
  await page.evaluate(() => window.__mn5.grid.scrollToTop());
  await page.waitForTimeout(300);
  // 5. メモを削除(メニュー)
  await L.rightClickCell(page, 'H-000006', 'content');
  out('5 menu', await L.menuItems(page));
  await L.chooseMenu(page, 'メモを削除');
  out('5 changes', await changes());
  out('5 hasNote', await hasNote('H-000006', 'content'));
  // 5b. 空にして保存で消す
  await L.clickCell(page, 'H-000005', 'staff');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out('5b changes', await changes());
  // 5c. ダイアログの「削除」ボタン
  await L.clickCell(page, 'H-000002', 'staff');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  const d5c = await L.noteDialog(page);
  out('5c dialog', d5c);
  const delBtn = page.locator('.ssg-note-editor button', { hasText: '削除' });
  out('5c delete button count', await delBtn.count());
  if (await delBtn.count()) { await delBtn.first().click(); await page.waitForTimeout(200); }
  out('5c changes', await changes());
  // 6. 見るだけのメモ
  await L.rightClickCell(page, 'H-000003', 'status');
  await L.chooseMenu(page, 'メモを見る');
  await page.waitForTimeout(300);
  out('6 readonly dialog', await L.noteDialog(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s3-readonly-${tag}.png` });
  await page.keyboard.type('書けない?');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out('6 after typing', await L.noteDialog(page));
  await page.keyboard.press('Escape');
  out('6 changes', await changes());
  // 7. 列の cellNote と書いたメモが同じセル
  await L.rightClickCell(page, 'H-000013', 'count');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('記入漏れではない');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out('7 changes', await changes());
  out('7 tooltip', await tooltipOf('H-000013', 'count'));
  out('7 aria-description', await page.locator(L.cellSel('H-000013', 'count')).getAttribute('aria-description'));
  await L.rightClickCell(page, 'H-000013', 'count');
  out('7 menu', await L.menuItems(page));
  await page.keyboard.press('Escape');
  // 8. 同じ文のまま保存 → 呼ばない
  await L.clickCell(page, 'H-000013', 'count');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  out('8 value', (await L.noteDialog(page))?.value);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out('8 changes', await changes());
  out('notes final', await L.notes(page));
  console.log('LOGS\n' + logs.filter((l) => !l.includes('EFFECT_WRITES') && !l.startsWith('[EFFECT')).join('\n'));
  await browser.close();
})();
