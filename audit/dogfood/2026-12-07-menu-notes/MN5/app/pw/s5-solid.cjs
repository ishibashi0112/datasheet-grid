// 横に長い表でメモの画面を開いたまま横に流す・ページを流す・右端の列・<Show> の出し入れ・ハンドルの openCellNote
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const tag = q.replace(/\W/g, '') || 'signal';
  const { browser, page, logs } = await L.setup(q);
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  // 1. メモの画面を開いたまま横に流す(書き換えなし / あり)
  await L.rightClickCell(page, 'H-000004', 'checker');
  await L.chooseMenu(page, 'メモを追加');
  const b0 = await L.cellBox(page, 'H-000004', 'checker', { check: false });
  out('1 dialog', (await L.noteDialog(page)).rect);
  await page.mouse.move(b0.x + 30, b0.y + 120);
  await page.mouse.wheel(300, 0);
  await page.waitForTimeout(500);
  out('1 after hscroll (no edit) dialog', await L.noteDialog(page));
  out('1 notes changes', (await L.logOf(page, 'notesChange')).length);
  await page.evaluate(() => window.__mn5.grid.setScrollPosition({ left: 0 }));
  await page.waitForTimeout(300);
  await L.rightClickCell(page, 'H-000004', 'checker');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('横に流して保存');
  await page.mouse.move(b0.x + 30, b0.y + 120);
  await page.mouse.wheel(300, 0);
  await page.waitForTimeout(500);
  out('1b after hscroll (edit) dialog', await L.noteDialog(page));
  out('1b notes', (await L.logOf(page, 'notesChange')).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.columnKey, e.detail.change.note?.text]));
  // 2. 右端の列(備考)のメモ: 画面は左に開く
  await page.evaluate(() => window.__mn5.grid.scrollToCell(0, window.__mn5.grid.getColIndex('remarks')));
  await page.waitForTimeout(400);
  await L.rightClickCell(page, 'H-000010', 'remarks');
  out('2 menu', await L.menuItems(page));
  await L.chooseMenu(page, 'メモを編集');
  await page.waitForTimeout(300);
  const rb = await L.cellBox(page, 'H-000010', 'remarks', { check: false });
  out('2 remarks cell', rb);
  out('2 dialog', await L.noteDialog(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s5-rightedge-${tag}.png` });
  await page.keyboard.press('Escape');
  // 下の端の行のメモ: 上へずらす
  const lastVisible = await page.evaluate(() => { const r = window.__mn5.grid.getVisibleRowRange(); return r; });
  out('2b visible range', lastVisible);
  await page.evaluate(() => window.__mn5.grid.setScrollPosition({ left: 0 }));
  await page.waitForTimeout(300);
  const k17 = 'H-000018';
  // 一番下に見えている行を探す
  const bottomKey = await page.evaluate(() => {
    const body = document.querySelector('.ssg-shell');
    const rows = [...document.querySelectorAll('[data-pane="center"][data-row-key], [data-row-key]')];
    const footer = document.querySelector('.ssg-bottom-bar, [class*="bottom"]');
    let best = null;
    for (const r of rows) { const rc = r.getBoundingClientRect(); if (rc.bottom < 760 && (!best || rc.bottom > best.b)) best = { k: r.getAttribute('data-row-key'), b: rc.bottom }; }
    return best;
  });
  out('2c bottom row', bottomKey);
  await L.rightClickCell(page, bottomKey.k, 'content');
  await L.chooseMenu(page, 'メモを追加');
  out('2c bottom dialog', await L.noteDialog(page));
  out('2c bottom cell', await L.cellBox(page, bottomKey.k, 'content', { check: false }));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s5-bottom-${tag}.png` });
  await page.keyboard.press('Escape');
  // 3. ハンドルの openCellNote(アクティブセル / 遠くの行)
  await L.clickCell(page, 'H-000006', 'shift');
  await page.getByRole('button', { name: '選んだセルにメモ' }).click();
  await page.waitForTimeout(300);
  out('3 openCellNote active', (await L.logOf(page, 'openCellNote')).slice(-1)[0]?.detail, await L.noteDialog(page));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '15000 行目の内容にメモ' }).click();
  await page.waitForTimeout(600);
  out('3 openCellNote far', (await L.logOf(page, 'openCellNoteFar')).slice(-1)[0]?.detail, await L.noteDialog(page));
  out('3 far visible range', await page.evaluate(() => window.__mn5.grid.getVisibleRowRange()));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s5-far-${tag}.png` });
  await page.keyboard.type('遠くの行のメモ');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  out('3 far change', (await L.logOf(page, 'notesChange')).slice(-1).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.columnKey]));
  out('3 focus', await L.activeInfo(page));
  out('3 active', await page.evaluate(() => window.__mn5.grid.getActiveCell()));
  // 4. <Show> で表を隠して出す
  const oldHandle = await page.evaluateHandle(() => window.__mn5.grid);
  await page.getByRole('button', { name: '表を隠す' }).click();
  await page.waitForTimeout(400);
  out('4 hidden: old handle openCellNote', await page.evaluate((h) => h.openCellNote(0, 2), oldHandle));
  await page.getByRole('button', { name: '表を出す' }).click();
  await page.waitForTimeout(800);
  out('4 same handle object?', await page.evaluate((h) => h === window.__mn5.grid, oldHandle));
  out('4 marks after show', await L.checkMarks(page));
  await page.evaluate(() => window.__mn5.grid.scrollToTop());
  await page.waitForTimeout(300);
  await L.rightClickCell(page, 'H-000002', 'store');
  out('4 menu after show', await L.menuItems(page));
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('出し直した後のメモ');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  out('4 change after show', (await L.logOf(page, 'notesChange')).slice(-1).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.columnKey, e.detail.next.length]));
  await L.clickCell(page, 'H-000002', 'store');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  out('4 shift+f2 after show', await L.noteDialog(page));
  await page.keyboard.press('Escape');
  // 表を隠している間にメモの画面を開いたまま隠す
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('開いたまま隠す');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === '表を隠す').click());
  await page.waitForTimeout(400);
  out('4b dialog after hide', await L.noteDialog(page));
  out('4b changes', (await L.logOf(page, 'notesChange')).slice(-1).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.note?.text]));
  await page.getByRole('button', { name: '表を出す' }).click();
  await page.waitForTimeout(600);
  console.log('LOGS\n' + logs.filter((l) => !l.startsWith('[EFFECT_WRITES_OWN_SOURCE] ') && !l.startsWith('[IMMUTABLE_UPDATE_IN_STORE] ')).join('\n'));
  await browser.close();
})();
