const L = require('./lib.cjs');
const X = require('./xlsxcheck.cjs');
async function check(page, label, options) {
  const res = await page.evaluate(async (options) => {
    const g = window.__app.grid();
    const data = g.getExportData({ ...options, includeCellSpans: true, includeRowKeys: true });
    const base64 = await window.__app.exportXlsx(options);
    const rowsById = Object.fromEntries(window.__app.rows().map((r) => [r.id, r]));
    return { columns: data.columns, rowKeys: data.rowKeys, cellSpans: data.cellSpans, rows: data.rows.map((r) => r.map((c) => c.value)), texts: data.rows.map((r) => r.map((c) => c.text)), base64, rowsById };
  }, options);
  const expected = X.expectedSpans(res.columns, res.rowKeys, res.rowsById, options.__expect || {});
  const cmp = X.compareSpans(res.cellSpans || [], expected);
  const x = await X.readXlsx(res.base64);
  const wantRanges = X.spansToRanges(res.cellSpans || []);
  const rangeOk = JSON.stringify(wantRanges) === JSON.stringify(x.merges);
  // 結合の左上の値が rows の値と同じか
  const badTopLeft = [];
  for (const s of res.cellSpans || []) {
    const v = x.values[s.row + 1]?.[s.col];
    const want = res.rows[s.row][s.col];
    if ((v ?? null) !== (want ?? null)) badTopLeft.push({ s, v, want });
  }
  console.log(`[${label}] cols=${res.columns.map((c) => c.key).join(',')} rows=${res.rows.length} spans=${(res.cellSpans || []).length} vs expected=${expected.length} missing=${JSON.stringify(cmp.missing.slice(0, 6))} extra=${JSON.stringify(cmp.extra.slice(0, 6))} xlsxMergesMatch=${rangeOk} xlsxMerges=${x.merges.length} badTopLeft=${JSON.stringify(badTopLeft.slice(0, 3))}`);
  if (!rangeOk) console.log('   want', wantRanges.slice(0, 10), 'got', x.merges.slice(0, 10));
  return { res, x };
}
(async () => {
  const { browser, page, logs } = await L.open();
  let r = await check(page, 'view', {});
  console.log('   first spans', JSON.stringify(r.res.cellSpans.slice(0, 5)));
  console.log('   xlsx rows 1-5', JSON.stringify(r.x.values.slice(0, 5)));
  await check(page, 'raw', { scope: 'raw' });
  await check(page, 'rows 5..15', { rows: { start: 5, count: 10 } });
  // 並べ替え(取引先の昇順)
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'customer', direction: 'asc' }] }));
  await page.waitForTimeout(400);
  await check(page, 'sorted by customer', {});
  await page.screenshot({ path: __dirname + '/shots/08_sorted.png' });
  // 金額で並べ替え(結合がばらばらになる)
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'amount', direction: 'desc' }] }));
  await page.waitForTimeout(400);
  await check(page, 'sorted by amount', {});
  await page.evaluate(() => window.__app.grid().applyState({ sort: [] }));
  await page.waitForTimeout(300);
  // 全体フィルター
  await page.evaluate(() => window.__app.grid().applyState({ globalFilter: 'C-01' }));
  await page.waitForTimeout(700);
  await check(page, 'global filter C-01', {});
  await page.evaluate(() => window.__app.grid().applyState({ globalFilter: '' }));
  await page.waitForTimeout(700);
  // 単位を隠す
  await page.getByLabel('単位を隠す').check();
  await page.waitForTimeout(400);
  r = await check(page, 'unit hidden', { __expect: {} });
  await page.screenshot({ path: __dirname + '/shots/08_unit_hidden.png' });
  await page.getByLabel('単位を隠す').uncheck();
  await page.waitForTimeout(300);
  // ページ送り
  await page.getByLabel('ページ送り').check();
  await page.waitForTimeout(400);
  await check(page, 'paged: view', {});
  await check(page, 'paged: page 1', { scope: 'page' });
  await page.evaluate(() => window.__app.grid().setPage(1));
  await page.waitForTimeout(400);
  r = await check(page, 'paged: page 2', { scope: 'page' });
  console.log('   page2 first rowKeys', r.res.rowKeys.slice(0, 4));
  await page.getByLabel('ページ送り').uncheck();
  await page.waitForTimeout(300);
  // 選んだ範囲(INV-2 の中ほどから INV-3 の中ほどまで、取引先..金額)
  await page.evaluate(() => window.__app.grid().selectRange({ start: { row: 5, col: 1 }, end: { row: 11, col: 6 } }));
  await page.waitForTimeout(300);
  console.log('   selection after selectRange', JSON.stringify(await page.evaluate(() => window.__app.grid().getSelection())));
  r = await check(page, 'selection', { scope: 'selection' });
  console.log('   sel spans', JSON.stringify(r.res.cellSpans), 'rowKeys', r.res.rowKeys);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
