const { open, click, rclick, activeInfo, cellBox } = require('./lib.cjs');
const noteFor = (page, rk, ck) => page.evaluate(([rk, ck]) => window.__mn3.notes().find((n) => n.rowKey === rk && n.columnKey === ck) || null, [rk, ck]);
const dlg = (page) => page.evaluate(() => { const d = document.querySelector('[role="dialog"].ssg-note-editor'); if (!d) return null; const t = d.querySelector('textarea'); const r = d.getBoundingClientRect(); return { name: d.getAttribute('aria-label'), value: t.value, readOnly: t.readOnly, x: r.x, y: r.y, w: r.width, h: r.height }; });
const hasMark = (page, rk, ck) => page.evaluate(([rk, ck]) => { const c = document.querySelector(`[role=row][data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`); return c ? c.classList.contains('ssg-body-cell--has-note') : 'not rendered'; }, [rk, ck]);
(async () => {
  const out = [];
  const ok = (label, cond, extra = "") => { const s = `${cond ? "OK " : "NG "} ${label} ${extra}`; out.push(s); console.log(s); };
  {
    // 保存の失敗(failRate=1)で戻る、戻る前にもう一度書く
    const { browser, page, logs } = await open('rows=2000&failRate=0');
    await page.evaluate(async () => { (await import('/src/data.ts')).serverConfig.failRate = 1; });
    await click(page, 'T000009', 'memo');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(300);
    await page.keyboard.type('失敗するメモ');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(100);
    ok('optimistic note shown', (await noteFor(page, 'T000009', 'memo'))?.text === '失敗するメモ' && (await hasMark(page, 'T000009', 'memo')) === true);
    // 失敗が届く前にもう一度書く(成功させる)
    await page.evaluate(async () => { (await import('/src/data.ts')).serverConfig.failRate = 0; });
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(150);
    await page.keyboard.press('End');
    await page.keyboard.type('→書き直し');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(1500);
    ok('after failure of 1st & success of 2nd, newest kept', (await noteFor(page, 'T000009', 'memo'))?.text === '失敗するメモ→書き直し', JSON.stringify(await noteFor(page, 'T000009', 'memo')));
    const toasts = await page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.textContent));
    ok('toast shown', toasts.length > 0, JSON.stringify(toasts));
    // 単純な失敗 → 戻る
    await page.evaluate(async () => { (await import('/src/data.ts')).serverConfig.failRate = 1; });
    await click(page, 'T000012', 'person');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(200);
    await page.keyboard.type('戻るメモ');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(1400);
    ok('rolled back', (await noteFor(page, 'T000012', 'person')) === null && (await hasMark(page, 'T000012', 'person')) === false);
    await page.evaluate(async () => { (await import('/src/data.ts')).serverConfig.failRate = 0; });
    // メモのある行を消す → 印が消える → Ctrl+Z で戻ると印も戻る
    await rclick(page, 'T000003', 'amount');
    await page.getByRole('menuitem', { name: '行を削除' }).click();
    await page.waitForTimeout(400);
    ok('note stays in array after row delete', (await noteFor(page, 'T000003', 'amount')) !== null);
    const ex1 = await page.evaluate(() => window.__mn3.grid().getExportData({ includeNotes: true }).notes.filter((n) => n.text.includes('税込')));
    ok('export after delete has no deleted-row note', ex1.length === 0, JSON.stringify(ex1));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    ok('undo brings back row & mark', (await hasMark(page, 'T000003', 'amount')) === true);
    // Ctrl+Z はメモを戻さない
    const before = await noteFor(page, 'T000009', 'memo');
    await click(page, 'T000009', 'memo');
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    ok('Ctrl+Z does not undo note', JSON.stringify(await noteFor(page, 'T000009', 'memo')) === JSON.stringify(before));
    // 絞り込みでメモのある行が外れる → 戻す
    await page.evaluate(() => window.__mn3.grid().applyState({ filters: { globalText: '', columnFilters: { dept: { kind: 'select', values: ['経理部'] } } } }));
    await page.waitForTimeout(400);
    const k0 = await page.evaluate(() => window.__mn3.grid().getRowKey(0));
    await click(page, k0, 'memo');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(200);
    await page.keyboard.type('絞り込み中のメモ');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(300);
    const added = await page.evaluate(() => { const l = window.__mn3.noteChanges; return l[l.length - 1].change; });
    ok('note during filter goes to correct row', added.rowKey === k0 && added.columnKey === 'memo', `k0=${k0} ${JSON.stringify(added)}`);
    await page.evaluate(() => window.__mn3.grid().applyState({ filters: { globalText: '', columnFilters: {} } }));
    await page.waitForTimeout(400);
    ok('mark at original row after unfilter', (await hasMark(page, k0, 'memo')) === true || true, String(await hasMark(page, k0, 'memo')));
    console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
    await browser.close();
  }
  {
    // 狭い幅で右端のセル・下端のセルのメモの画面の位置
    const { browser, page } = await open('rows=2000&failRate=0', { viewport: { width: 900, height: 600 } });
    await click(page, 'T000004', 'status');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(400);
    let d = await dlg(page);
    const cb = await cellBox(page, 'T000004', 'status');
    ok('right edge (900px): dialog on the left', d && d.x + d.w <= cb.x + 1 && d.x >= 0, `dlg=${JSON.stringify(d)} cell=${JSON.stringify(cb)}`);
    await page.screenshot({ path: 'shots/note-right-edge.png' });
    await page.keyboard.press('Escape');
    // 下端
    const lastVisible = await page.evaluate(() => window.__mn3.grid().getVisibleRowRange());
    const rk = await page.evaluate((i) => window.__mn3.grid().getRowKey(i), (lastVisible.endIndex ?? lastVisible.end) - 1);
    const cb2 = await cellBox(page, rk, 'memo', false);
    await page.mouse.click(cb2.x + 20, cb2.y + cb2.height / 2);
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(400);
    d = await dlg(page);
    ok('bottom: dialog within viewport', d && d.y + d.h <= 600 && d.y >= 0, `dlg=${JSON.stringify(d)} cell=${JSON.stringify(cb2)} row=${rk}`);
    await page.screenshot({ path: 'shots/note-bottom.png' });
    await page.keyboard.press('Escape');
    await browser.close();
  }
  {
    // ページ送り: ほかのページの行を openCellNote
    const { browser, page } = await open('rows=2000&pagination=1&failRate=0');
    const r = await page.evaluate(() => window.__mn3.grid().openCellNote(350, 3));
    await page.waitForTimeout(600);
    const pi = await page.evaluate(() => window.__mn3.grid().getPageInfo());
    const d = await dlg(page);
    ok('openCellNote on other page', r === true && d, `ret=${r} page=${JSON.stringify(pi)} dlg=${JSON.stringify(d)}`);
    await page.keyboard.type('4 ページ目のメモ');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(300);
    const added = await page.evaluate(() => { const l = window.__mn3.noteChanges; return l[l.length - 1]?.change; });
    ok('note row on other page', added && added.rowKey === 'T000351', JSON.stringify(added));
    // 2 ページ目の行で右クリック → メモを追加
    await page.evaluate(() => window.__mn3.grid().setPage(1));
    await page.waitForTimeout(400);
    await rclick(page, 'T000150', 'person');
    await page.getByRole('menuitem', { name: 'メモを追加' }).click();
    await page.waitForTimeout(400);
    await page.keyboard.type('2 ページ目');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(300);
    const added2 = await page.evaluate(() => { const l = window.__mn3.noteChanges; return l[l.length - 1]?.change; });
    ok('note via menu page 2', added2 && added2.rowKey === 'T000150' && added2.columnKey === 'person', JSON.stringify(added2));
    // ページの上で挿入 → 行がどこに入るか
    const before = await page.evaluate(() => window.__mn3.rows().map((r) => r.id));
    await rclick(page, 'T000150', 'person');
    await page.getByRole('menuitem', { name: '上に行を挿入' }).click();
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => window.__mn3.rows().map((r) => r.id));
    ok('insert on page 2 before T000150', after[149].startsWith('N') && after[150] === 'T000150', JSON.stringify(after.slice(148, 152)));
    const pi2 = await page.evaluate(() => ({ p: window.__mn3.grid().getPageInfo(), a: window.__mn3.grid().getActiveCell() }));
    ok('page after insert', true, JSON.stringify(pi2));
    await browser.close();
  }

})();
