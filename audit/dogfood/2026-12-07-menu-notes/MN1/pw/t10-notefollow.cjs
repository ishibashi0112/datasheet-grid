const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar, cellBox, visibleRowKeys } = require('./common.cjs');
const marks = (page) => page.evaluate(() => [...document.querySelectorAll('[aria-label="部品の在庫"] .ssg-body-cell--has-note')].map((c) => `${c.closest('[role="row"]').getAttribute('data-row-key')}/${c.getAttribute('data-ssg-col-key')}`).sort());
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  console.log('初めの印', await marks(page));
  // part-3 の単価のメモのある行を削除
  await rightClick(page, 'part-3', 'name');
  await clickMenu(page, '行を削除');
  console.log('削除後 notes', await page.evaluate(() => window.__mn1.notes().map((n) => `${n.rowKey}/${n.columnKey}`)));
  console.log('削除後の印', await marks(page));
  // 消した行のあった位置(今は part-4)にメモの印が出ていないか
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z 後の印', await marks(page));
  // 行を上に挿入してメモがずれないか
  await rightClick(page, 'part-1', 'name');
  await clickMenu(page, '上に行を挿入');
  await page.waitForTimeout(200);
  console.log('上に挿入後の印', await marks(page));
  // 並べ替え(単価の昇順)
  await page.evaluate(() => window.__mn1.grid().scrollToTop());
  const v0 = await visibleRowKeys(page);
  await rightClick(page, v0[2], 'unitPrice');
  await clickMenu(page, '昇順で並び替え');
  await page.waitForTimeout(400);
  // part-3 の行をビューの中で探して、そのセルに印があるか
  const vi = await page.evaluate(() => window.__mn1.grid().getViewRowIndex('part-3'));
  await page.evaluate((vi) => window.__mn1.grid().scrollToRow(vi), vi);
  await page.waitForTimeout(400);
  console.log('並べ替え後 part-3 のビュー', vi, '印', (await marks(page)).filter((m) => m.startsWith('part-3') || m.startsWith('part-1/') || m.startsWith('part-10')));
  // 絞り込み(品名で)
  await page.evaluate(() => window.__mn1.grid().applyState({ sort: [], filters: { globalText: '', columnFilters: { category: { kind: 'set', values: ['ばね'] } } } }));
  await page.waitForTimeout(400);
  console.log('ばねで絞り込み後の印', await marks(page));
  // 書き出し(includeNotes)
  await page.evaluate(() => window.__mn1.grid().applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__mn1.grid().scrollToTop());
  await page.waitForTimeout(300);
  await rightClick(page, 'part-4', 'name');
  await clickMenu(page, '行を削除'); // part-4 は在庫 0(cellNote)
  const exp = await page.evaluate(() => window.__mn1.grid().getExportData({ includeNotes: true }));
  const cols = exp.columns.map((c) => c.key ?? c.title);
  console.log('columns', JSON.stringify(cols));
  const notes = exp.notes.slice(0, 12).map((nt) => ({ ...nt, partNo: exp.rows[nt.row]?.[0]?.value, col: cols[nt.col] }));
  console.log('notes(先頭)', JSON.stringify(notes));
  console.log('notes の数', exp.notes.length, 'rows', exp.rows.length);
  console.log('cellNote の 0 在庫数', await page.evaluate(() => window.__mn1.rows().filter((r) => r.stock === 0).length));
  // 絞り込みの間の書き出し
  await page.evaluate(() => window.__mn1.grid().applyState({ filters: { globalText: '', columnFilters: { category: { kind: 'set', values: ['ばね'] } } } }));
  await page.waitForTimeout(300);
  const exp2 = await page.evaluate(() => window.__mn1.grid().getExportData({ includeNotes: true }));
  console.log('絞り込み中 notes', exp2.notes.length, 'rows', exp2.rows.length, JSON.stringify(exp2.notes.slice(0, 3)));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
