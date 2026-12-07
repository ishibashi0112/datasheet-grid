const { open, click, rclick, menuItems, closeMenu, cellBox, rowHeaderBox } = require('./lib.cjs');
const ids = (page) => page.evaluate(() => window.__mn3.rows().map((r) => r.id));
const log = (...a) => console.log(...a);
const which = process.argv[2];
(async () => {
  if (!which || which === 'diff') {
    const { browser, page } = await open('rows=2000&failRate=0&diff=1');
    // T000006 を消して削除の行を出す
    await rclick(page, 'T000006', 'memo');
    await page.getByRole('menuitem', { name: '行を削除' }).click();
    await page.waitForTimeout(400);
    log('view keys 3..7', JSON.stringify(await page.evaluate(() => [3, 4, 5, 6, 7].map((i) => window.__mn3.grid().getRowKey(i)))));
    // 削除の行を含む範囲(ビューの 4..6 = T000005, 削除 T000006, T000007)
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 4, col: 3 }, end: { row: 6, col: 3 } }));
    await page.waitForTimeout(200);
    await rclick(page, 'T000005', 'memo');
    const m = await menuItems(page);
    log('diff: range incl removed row:', JSON.stringify(m.items.slice(4, 8)));
    const before = await ids(page);
    const name = m.items.find((t) => t.includes('行を削除')).replace(' {danger}', '');
    await page.getByRole('menuitem', { name, exact: true }).click();
    await page.waitForTimeout(400);
    const after = await ids(page);
    log('diff: deleted:', JSON.stringify(before.filter((k) => !after.includes(k))));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    // 削除の行から始まる範囲で「上に挿入」
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 5, col: 3 }, end: { row: 6, col: 3 } }));
    await rclick(page, 'T000007', 'memo');
    const m2 = await menuItems(page);
    log('diff: range starting at removed row:', JSON.stringify(m2.items.slice(4, 8)));
    const b2 = await ids(page);
    await page.getByRole('menuitem', { name: m2.items[4].replace(/ \{.*$/, ''), exact: true }).click();
    await page.waitForTimeout(400);
    const a2 = await ids(page);
    log('diff: insert above → rows[4..7]', JSON.stringify(a2.slice(4, 8)), 'len', b2.length, '->', a2.length);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    // 範囲の内容を消す(削除の行を含む)
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 4, col: 3 }, end: { row: 6, col: 3 } }));
    await rclick(page, 'T000005', 'memo');
    await page.getByRole('menuitem', { name: '内容を消す' }).click();
    await page.waitForTimeout(400);
    log('diff: clear incl removed row:', JSON.stringify(await page.evaluate(() => window.__mn3.rows().slice(3, 7).map((r) => r.id + ':' + r.memo))));
    // 削除の行にメモは書けるか(Shift+F2)
    await page.evaluate(() => { window.__mn3.grid().selectCell(5, 3); window.__mn3.grid().focus(); });
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(300);
    log('diff: active after selectCell(5,3)', JSON.stringify(await page.evaluate(() => ({ a: window.__mn3.grid().getActiveCell(), k5: window.__mn3.grid().getRowKey(5), k4: window.__mn3.grid().getRowKey(4), k6: window.__mn3.grid().getRowKey(6) }))));
    log('diff: Shift+F2 on removed row opens?', await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d && d.getAttribute('aria-label'); }));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+F10');
    await page.waitForTimeout(300);
    log('diff: Shift+F10 on removed row:', JSON.stringify(await menuItems(page)), 'target', JSON.stringify(await page.evaluate(() => window.__mn3.menuOpens.slice(-1)[0].target)));
    await closeMenu(page);
    await browser.close();
  }
  if (!which || which === 'group') {
    const { browser, page } = await open('rows=2000&failRate=0&rowGroup=1');
    // ビュー 0 = グループ行, 1.. = データ。範囲 0..3
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 0, col: 2 }, end: { row: 3, col: 2 } }));
    await page.waitForTimeout(200);
    await rclick(page, 'T000002', 'amount');
    const m = await menuItems(page);
    log('group: range incl group row:', JSON.stringify(m.items.slice(0, 8)));
    const before = await ids(page);
    const name = m.items.find((t) => t.includes('行を削除')).replace(' {danger}', '');
    await page.getByRole('menuitem', { name, exact: true }).click();
    await page.waitForTimeout(400);
    const after = await ids(page);
    log('group: deleted keys', JSON.stringify(before.filter((k) => !after.includes(k))));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    // グループを閉じて範囲の中 = 閉じたグループの行を含む範囲で削除
    await page.evaluate(() => window.__mn3.grid().collapseAllGroups());
    await page.waitForTimeout(300);
    const gk = await page.evaluate(() => window.__mn3.grid().getGroupRows().slice(0, 3).map((g) => ({ key: g.key ?? g.groupKey, n: g.count ?? g.childCount })));
    log('groups', JSON.stringify(gk));
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 0, col: 2 }, end: { row: 2, col: 2 } }));
    await page.waitForTimeout(200);
    // 閉じたグループ行の上で右クリック(セル)
    const ok = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row[data-pane="center"]:not([data-row-key])'); return !!r; });
    log('collapsed group rows present', ok);
    await page.evaluate(() => { window.__mn3.grid().selectCell(0, 2); window.__mn3.grid().focus(); });
    await page.keyboard.press('Shift+F10');
    await page.waitForTimeout(300);
    log('group: Shift+F10 on collapsed group row:', JSON.stringify(await menuItems(page)));
    await closeMenu(page);
    // 範囲を開いたグループ 2 つ分にまたがらせてクリア
    await page.evaluate(() => window.__mn3.grid().expandAllGroups());
    await page.waitForTimeout(300);
    await browser.close();
  }
  if (!which || which === 'page') {
    const { browser, page } = await open('rows=2000&failRate=0&pagination=1');
    // 1 ページ目の最後の行の下に挿入
    await page.evaluate(() => { window.__mn3.grid().scrollToRow(99); });
    await page.waitForTimeout(300);
    await rclick(page, 'T000100', 'memo');
    await page.getByRole('menuitem', { name: '下に行を挿入' }).click();
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ ids: window.__mn3.rows().slice(98, 102).map((r) => r.id), page: window.__mn3.grid().getPageInfo(), active: window.__mn3.grid().getActiveCell() }));
    log('page: insert below last row of page 1:', JSON.stringify(r));
    await page.screenshot({ path: 'shots/page-insert-below.png' });
    // ページ 1 で全部(100 行)を選んで削除 → ページは?
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__mn3.grid().setPage(19));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 1900, col: 0 }, end: { row: 1999, col: 6 } }));
    await page.waitForTimeout(200);
    const k = await page.evaluate(() => window.__mn3.grid().getRowKey(1902));
    await rclick(page, k, 'memo');
    const m = await menuItems(page);
    log('page: last page all rows menu:', JSON.stringify(m.items.slice(4, 8)));
    await page.getByRole('menuitem', { name: '100 行を削除' }).click();
    await page.waitForTimeout(500);
    log('page: after deleting last page:', JSON.stringify(await page.evaluate(() => ({ n: window.__mn3.rows().length, page: window.__mn3.grid().getPageInfo(), active: window.__mn3.grid().getActiveCell(), sel: window.__mn3.grid().getSelection() }))));
    // Ctrl+A でページ全体?
    await page.evaluate(() => window.__mn3.grid().setPage(0));
    await page.waitForTimeout(300);
    await click(page, 'T000003', 'memo');
    await page.keyboard.press('Control+a');
    await page.waitForTimeout(200);
    log('page: Ctrl+A selection', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getSelection())));
    await rclick(page, 'T000003', 'memo');
    log('page: Ctrl+A menu:', JSON.stringify((await menuItems(page)).items.slice(4, 8)));
    await closeMenu(page);
    await browser.close();
  }
  if (!which || which === 'hf') {
    const { browser, page } = await open('rows=2000&failRate=0&headerFilters=1');
    for (const ck of ['memo', 'amount', 'date', 'dept', 'person']) {
      await rclick(page, 'T000003', ck);
      const it = (await menuItems(page)).items.find((t) => t.includes('絞り込む'));
      await page.getByRole('menuitem', { name: it, exact: true }).click();
      await page.waitForTimeout(500);
      const hf = await page.evaluate((ck) => { const c = document.querySelector(`.ssg-header-filter-row [data-ssg-header-filter-key="${ck}"]`); return c ? { text: c.querySelector('input')?.value ?? c.textContent, active: c.hasAttribute('data-ssg-filter-active') } : null; }, ck);
      const st = await page.evaluate((ck) => window.__mn3.grid().getState().filters.columnFilters[ck], ck);
      log(`hf: ${it} → header filter`, JSON.stringify(hf), 'state', JSON.stringify(st), 'count', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getRowCounts())));
      await page.evaluate(() => window.__mn3.grid().applyState({ filters: { globalText: '', columnFilters: {} } }));
      await page.waitForTimeout(300);
    }
    await page.screenshot({ path: 'shots/hf-after.png' });
    // 空のセルで
    await page.evaluate(() => window.__mn3.grid().setCellValues([{ rowKey: 'T000003', columnKey: 'memo', value: '' }]));
    await page.waitForTimeout(200);
    await rclick(page, 'T000003', 'memo');
    const it = (await menuItems(page)).items.find((t) => t.includes('絞り込む'));
    log('empty cell item:', it);
    await page.getByRole('menuitem', { name: it, exact: true }).click();
    await page.waitForTimeout(500);
    log('empty filter state', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getState().filters.columnFilters)), JSON.stringify(await page.evaluate(() => window.__mn3.grid().getRowCounts())));
    await browser.close();
  }
  if (!which || which === 'newrow') {
    const { browser, page } = await open('rows=2000&failRate=0&newRow=1');
    await rclick(page, 'T002000', 'memo');
    await page.getByRole('menuitem', { name: '下に行を挿入' }).click();
    await page.waitForTimeout(400);
    log('newRow: insert below last data row:', JSON.stringify(await page.evaluate(() => ({ last: window.__mn3.rows().slice(-2).map((r) => r.id), active: window.__mn3.grid().getActiveCell(), lastView: [2000, 2001].map((i) => window.__mn3.grid().getRowKey(i)) }))));
    // 下書きがある状態で別の行を右クリック → 削除
    await page.evaluate(() => window.__mn3.grid().focusNewRow());
    await page.waitForTimeout(200);
    await page.keyboard.type('下書きの摘要');
    await page.waitForTimeout(100);
    const vis = await page.evaluate(() => [...document.querySelectorAll('[data-pane=center].ssg-body-row')].map((e) => e.getAttribute('data-row-key')).slice(-4));
    log('rows near end', JSON.stringify(vis));
    await rclick(page, 'T001999', 'memo');
    log('newRow: menu while editing draft:', JSON.stringify(await menuItems(page)));
    const m = await menuItems(page);
    if (m.items) {
      await page.getByRole('menuitem', { name: '行を削除' }).click();
      await page.waitForTimeout(400);
    }
    log('newRow: after delete while draft:', JSON.stringify(await page.evaluate(() => ({ last: window.__mn3.rows().slice(-3).map((r) => r.id + ':' + r.memo), n: window.__mn3.rows().length }))));
    await browser.close();
  }
  if (!which || which === 'ro') {
    const { browser, page } = await open('rows=2000&failRate=0&readOnly=1');
    await rclick(page, 'T000005', 'memo');
    await page.getByRole('menuitem', { name: 'メモを追加' }).click();
    await page.waitForTimeout(400);
    await page.keyboard.type('読み取り専用の表のメモ');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(300);
    log('readOnly note:', JSON.stringify(await page.evaluate(() => window.__mn3.noteChanges.slice(-1)[0]?.change)));
    // readOnly で Ctrl+X / Delete は無効、メニューに出ないこと(済)
    await browser.close();
  }
})();
