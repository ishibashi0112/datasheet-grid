// newRow の付け外しと <Show> の出し入れ(下書きがあるとき)
const { open, changes, rowsLen } = require('./lib.cjs');
const { cell, addLine } = require('./flowlib.cjs');
const q = process.argv[2] || '?rows=100';
(async () => {
  const { browser, page, logs } = await open(q);
  let seen = 0;
  const fresh = () => { const f = logs.slice(seen); seen = logs.length; return f.map((l) => l.split('\n')[0].slice(0, 180)); };
  const st = () => page.evaluate(() => { const r = document.querySelector('.ssg-body-row--new[data-pane=left]'); return r ? { state: r.getAttribute('data-ssg-new-row'), key: r.getAttribute('data-row-key'), code: r.querySelector('[data-ssg-col-key=code]')?.textContent } : null; });
  const calls = () => page.evaluate(() => window.__e5.createRowCalls());
  // A: 下書き(編集していない)で newRow を外す → 戻す
  await page.click('#btn-add'); await page.keyboard.type('draft-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  console.log('A draft', JSON.stringify(await st()), 'rows', await rowsLen(page), 'calls', await calls());
  await page.click('#toggle-new-row'); await page.waitForTimeout(200);
  console.log('A newRow off: input row', JSON.stringify(await st()), 'rows', await rowsLen(page), 'last', JSON.stringify((await page.evaluate(() => window.__e5.rows().at(-1))).code), 'active', JSON.stringify(await page.evaluate(() => window.__e5.grid().getActiveCell())), 'console', fresh());
  await page.click('#toggle-new-row'); await page.waitForTimeout(200);
  console.log('A newRow on again', JSON.stringify(await st()), 'rows', await rowsLen(page), 'calls', await calls(), 'console', fresh());
  // B: 下書きを編集中に newRow を外す(チェックボックスを押す = フォーカスが外へ)
  await page.click('#btn-add'); await page.keyboard.type('draft-2'); await page.waitForTimeout(100);
  await page.click('#toggle-new-row'); await page.waitForTimeout(200);
  console.log('B newRow off while editing: rows', await rowsLen(page), 'last', JSON.stringify((await page.evaluate(() => window.__e5.rows().at(-1))).code), 'console', fresh());
  await page.click('#toggle-new-row'); await page.waitForTimeout(200);
  console.log('B newRow on again', JSON.stringify(await st()), 'rows', await rowsLen(page), 'calls', await calls(), 'console', fresh());
  // C: ハンドルで newRow を外す(フォーカスはグリッドのまま・編集していない下書き)
  await page.click('#btn-add'); await page.keyboard.type('draft-3'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  await page.evaluate(() => window.__e5.setNewRowOn(false)); await page.waitForTimeout(200);
  console.log('C newRow off via code: rows', await rowsLen(page), 'last', JSON.stringify((await page.evaluate(() => window.__e5.rows().at(-1))).code), 'active', JSON.stringify(await page.evaluate(() => window.__e5.grid().getActiveCell())), 'console', fresh());
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
  console.log('C keys after off', JSON.stringify(await page.evaluate(() => window.__e5.grid().getActiveCell())), 'console', fresh());
  await page.evaluate(() => window.__e5.setNewRowOn(true)); await page.waitForTimeout(200);
  console.log('C on again', JSON.stringify(await st()), 'rows', await rowsLen(page), 'console', fresh());
  // D: <Show> で表を隠す(下書きがあり、ほかに未保存もある)
  const before = await changes(page);
  console.log('D before hide: changes', before.addedCount, before.rowCount, 'status', await page.textContent('#status'));
  await page.click('#btn-add'); await page.keyboard.type('draft-4'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  await page.click('#toggle-grid'); await page.waitForTimeout(300);
  console.log('D hidden: rows', await rowsLen(page), 'last', JSON.stringify((await page.evaluate(() => window.__e5.rows().at(-1))).code), 'status', await page.textContent('#status'), 'console', fresh());
  console.log('D handle while hidden: getChanges', JSON.stringify(await page.evaluate(() => { const c = window.__e5.grid().getChanges(); return { a: c.addedCount, r: c.rowCount, keys: (c.added || []).map((x) => x.row.code) }; })), 'focusNewRow', await page.evaluate(() => window.__e5.grid().focusNewRow()), 'console', fresh());
  await page.click('#toggle-grid'); await page.waitForTimeout(400);
  console.log('D shown again: newRow', JSON.stringify(await st()), 'changes', JSON.stringify(await page.evaluate(() => { const c = window.__e5.grid().getChanges(); return { a: c.addedCount, r: c.rowCount }; })), 'status', await page.textContent('#status'), 'rows', await rowsLen(page), 'console', fresh());
  console.log('D focusNewRow after re-show', await page.evaluate(() => window.__e5.grid().focusNewRow()), 'calls', await calls());
  // E: 表を隠した間に保存が返る
  await page.selectOption('#fail-mode', 'never');
  await (await cell(page, 'L-000005', 'qty')).click(); await page.keyboard.type('3'); await page.keyboard.press('Enter');
  await page.click('#btn-save'); await page.waitForTimeout(100);
  await page.click('#toggle-grid'); await page.waitForTimeout(1200);
  console.log('E hidden during save: message', await page.textContent('#message'), 'console', fresh());
  await page.click('#toggle-grid'); await page.waitForTimeout(400);
  console.log('E re-show: status', await page.textContent('#status'), 'L-000005 qty client', await page.evaluate(() => window.__e5.rows().find((r) => r.id === 'L-000005').qty), 'server', await page.evaluate(() => window.__e5.server.snapshot().find((r) => r.id === 'L-000005').qty), 'console', fresh());
  await browser.close();
})();
