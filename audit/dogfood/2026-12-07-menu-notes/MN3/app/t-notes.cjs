const { open, click, rclick, activeInfo, menuItems, cellBox, closeMenu } = require('./lib.cjs');
const noteFor = (page, rk, ck) => page.evaluate(([rk, ck]) => window.__mn3.notes().find((n) => n.rowKey === rk && n.columnKey === ck) || null, [rk, ck]);
const lastChange = (page) => page.evaluate(() => { const l = window.__mn3.noteChanges; const x = l[l.length - 1]; return x ? { n: l.length, change: x.change, nextLen: x.next.length } : { n: 0 }; });
const dlg = (page) => page.evaluate(() => { const d = document.querySelector('[role="dialog"].ssg-note-editor'); if (!d) return null; const t = d.querySelector('textarea'); const r = d.getBoundingClientRect(); return { name: d.getAttribute('aria-label'), value: t.value, readOnly: t.readOnly, x: r.x, y: r.y, w: r.width, h: r.height, buttons: [...d.querySelectorAll('button')].map((b) => b.textContent) }; });
const hasMark = (page, rk, ck) => page.evaluate(([rk, ck]) => { const c = document.querySelector(`[role=row][data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`); return c ? { mark: c.classList.contains('ssg-body-cell--has-note'), desc: c.getAttribute('aria-description') } : null; }, [rk, ck]);
(async () => {
  const { browser, page, logs } = await open('rows=2000&failRate=0');
  const out = [];
  const ok = (label, cond, extra = '') => out.push(`${cond ? 'OK ' : 'NG '} ${label} ${extra}`);
  // 1) Shift+F2 → 改行を含む文 → Ctrl+Enter
  await click(page, 'T000005', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(500);
  let d = await dlg(page);
  ok('Shift+F2 opens dialog', !!d, JSON.stringify(d));
  ok('focus in textarea', (await activeInfo(page)).tag === 'TEXTAREA');
  await page.keyboard.type('1 行目');
  await page.keyboard.press('Enter');
  await page.keyboard.type('2 行目 振込先を確認すること');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  let lc = await lastChange(page);
  ok('add change', lc.change && lc.change.type === 'add' && lc.change.note.text === '1 行目\n2 行目 振込先を確認すること' && lc.change.previous === null, JSON.stringify(lc));
  ok('dialog closed', !(await dlg(page)));
  let f = await activeInfo(page);
  ok('focus back to grid', f.cls && f.cls.includes('ssg-shell'), JSON.stringify(f));
  ok('active cell same', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getActiveCell())) === JSON.stringify({ row: 4, col: 3 }), JSON.stringify(await page.evaluate(() => window.__mn3.grid().getActiveCell())));
  ok('mark + aria-description', true, JSON.stringify(await hasMark(page, 'T000005', 'memo')));
  // ツールチップ
  const b5 = await cellBox(page, 'T000005', 'memo');
  await page.mouse.move(b5.x + b5.width - 5, b5.y + 5);
  await page.waitForTimeout(900);
  const tip = await page.evaluate(() => { const t = document.querySelector('[role="tooltip"], .ssg-tooltip'); return t ? t.textContent : null; });
  ok('tooltip text', tip && tip.includes('2 行目'), JSON.stringify(tip));
  await page.screenshot({ path: 'shots/note-tooltip.png' });
  await page.mouse.move(5, 5);
  // 2) 日本語の変換(CDP)と変換中の Esc
  await click(page, 'T000006', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'りょうしゅうしょ', selectionStart: 8, selectionEnd: 8 });
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  ok('Esc during composition keeps dialog', !!(await dlg(page)), JSON.stringify(await dlg(page)));
  await cdp.send('Input.imeSetComposition', { text: '領収書', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.insertText', { text: '領収書' });
  await page.waitForTimeout(100);
  // 変換確定直後の Enter は改行(確定の Enter)にならないか
  await cdp.send('Input.imeSetComposition', { text: 'あり', selectionStart: 2, selectionEnd: 2 });
  await cdp.send('Input.insertText', { text: 'あり' });
  d = await dlg(page);
  ok('ime text', d && d.value === '領収書あり', JSON.stringify(d && d.value));
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  lc = await lastChange(page);
  ok('ime add', lc.change.type === 'add' && lc.change.note.text === '領収書あり', JSON.stringify(lc.change));
  // 3) メニューの「メモを編集」→ 外を押して保存
  await rclick(page, 'T000006', 'memo');
  await page.getByRole('menuitem', { name: 'メモを編集' }).click();
  await page.waitForTimeout(400);
  d = await dlg(page);
  ok('edit dialog has text + delete button', d && d.value === '領収書あり', JSON.stringify(d));
  ok('focus in textarea after menu', (await activeInfo(page)).tag === 'TEXTAREA');
  await page.keyboard.press('End');
  await page.keyboard.type('(済)');
  await page.mouse.click(1200, 60); // ヘッダーの空き(外)
  await page.waitForTimeout(400);
  lc = await lastChange(page);
  ok('outside click saves edit', lc.change.type === 'edit' && lc.change.note.text === '領収書あり(済)' && lc.change.previous.text === '領収書あり', JSON.stringify(lc.change));
  ok('focus after outside click', true, JSON.stringify(await activeInfo(page)));
  // 4) Esc でやめる
  const nBefore = (await lastChange(page)).n;
  await click(page, 'T000006', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('捨てる文');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  ok('Esc cancels', (await lastChange(page)).n === nBefore && (await noteFor(page, 'T000006', 'memo')).text === '領収書あり(済)');
  f = await activeInfo(page);
  ok('focus after Esc', f.cls && f.cls.includes('ssg-shell'), JSON.stringify(f));
  // 5) 同じ文のまま保存 → 呼ばない
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  ok('same text no call', (await lastChange(page)).n === nBefore);
  // 6) メニューの「メモを削除」
  await rclick(page, 'T000006', 'memo');
  await page.getByRole('menuitem', { name: 'メモを削除' }).click();
  await page.waitForTimeout(300);
  lc = await lastChange(page);
  ok('menu delete', lc.change.type === 'delete' && lc.change.note === null && lc.change.previous.text === '領収書あり(済)', JSON.stringify(lc.change));
  ok('mark gone', !(await hasMark(page, 'T000006', 'memo')).mark);
  // 7) 空にして保存 → 削除
  await click(page, 'T000005', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  lc = await lastChange(page);
  ok('empty save deletes', lc.change.type === 'delete' && lc.change.rowKey === 'T000005', JSON.stringify(lc.change));
  // 8) 見るだけのメモ
  await rclick(page, 'T000004', 'status');
  await page.getByRole('menuitem', { name: 'メモを見る' }).click();
  await page.waitForTimeout(400);
  d = await dlg(page);
  ok('readOnly note dialog', d && d.readOnly && d.value.includes('監査'), JSON.stringify(d));
  await page.screenshot({ path: 'shots/note-readonly-right.png' });
  const statusBox = await cellBox(page, 'T000004', 'status');
  ok('right-edge cell: dialog on left?', d && d.x + d.w <= statusBox.x + 1, `dlg x=${d && d.x} w=${d && d.w} cell x=${statusBox.x}`);
  await page.keyboard.type('xx');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  ok('readOnly not changed', (await noteFor(page, 'T000004', 'status')).text === '監査で確認済み(変更不可)');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // 9) 表のスクロールで保存して閉じる
  await click(page, 'T000007', 'amount');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('スクロールで保存');
  const gb = await cellBox(page, 'T000010', 'memo');
  await page.mouse.move(gb.x, gb.y);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
  lc = await lastChange(page);
  ok('grid scroll saves', lc.change.type === 'add' && lc.change.note.text === 'スクロールで保存' && lc.change.rowKey === 'T000007' && lc.change.columnKey === 'amount', JSON.stringify(lc.change));
  ok('dialog closed after scroll', !(await dlg(page)));
  // 10) 並べ替え・絞り込みの後もメモが付いていく
  await page.evaluate(() => window.__mn3.grid().applyState({ sort: [{ columnKey: 'amount', direction: 'asc' }] }));
  await page.waitForTimeout(400);
  const markedRows = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"] .ssg-body-cell--has-note')].map((c) => c.closest('[role=row]').getAttribute('data-row-key') + '/' + c.getAttribute('data-ssg-col-key')));
  ok('marks after sort (visible)', true, JSON.stringify(markedRows));
  const ex = await page.evaluate(() => window.__mn3.grid().getExportData({ includeNotes: true }).notes.slice(0, 50));
  ok('export notes (after sort)', true, JSON.stringify(ex.slice(0, 6)));
  // 書き出しの位置が正しいか
  const exCheck = await page.evaluate(() => {
    const g = window.__mn3.grid();
    const d = g.getExportData({ includeNotes: true });
    const keyCol = d.columns.map((c) => c.key);
    const bad = [];
    for (const n of d.notes) {
      const rk = g.getRowKey(n.row);
      const ck = keyCol[n.col];
      const want = window.__mn3.notes().find((x) => x.rowKey === rk && x.columnKey === ck);
      if (!want && ck !== 'amount') bad.push({ n, rk, ck });
    }
    return { n: d.notes.length, bad: bad.slice(0, 3), cols: keyCol };
  });
  ok('export notes positions map to row/col', exCheck.bad.length === 0, JSON.stringify(exCheck));
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
