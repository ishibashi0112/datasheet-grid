const L = require('./lib.cjs');
const X = require('./xlsxcheck.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  await page.locator('.invoice-grid input[placeholder="グローバルフィルター"]').fill('C-01');
  await page.waitForTimeout(800);
  const res = await page.evaluate(async () => {
    const g = window.__app.grid();
    const data = g.getExportData({ includeCellSpans: true, includeRowKeys: true });
    return { columns: data.columns, rowKeys: data.rowKeys, cellSpans: data.cellSpans, rows: data.rows.map((r) => r.map((c) => c.value)), base64: await window.__app.exportXlsx({}), rowsById: Object.fromEntries(window.__app.rows().map((r) => [r.id, r])) };
  });
  const exp = X.expectedSpans(res.columns, res.rowKeys, res.rowsById);
  const x = await X.readXlsx(res.base64);
  console.log('filtered: rows', res.rows.length, 'spans', res.cellSpans.length, 'cmp', JSON.stringify(X.compareSpans(res.cellSpans, exp)), 'xlsx merges match', JSON.stringify(X.spansToRanges(res.cellSpans)) === JSON.stringify(x.merges));
  // 画面の結合と比べる(見えている所)
  const dom = await page.evaluate(() => [...document.querySelectorAll('.invoice-grid .ssg-body-cell--spanned')].map((el) => `${el.closest('[data-row-key]').getAttribute('data-row-key')}:${el.getAttribute('data-ssg-col-key')}:${el.getAttribute('aria-rowspan') || 1}x${el.getAttribute('aria-colspan') || 1}`));
  const fromExport = res.cellSpans.map((s) => `${res.rowKeys[s.row]}:${res.columns[s.col].key}:${s.rowSpan}x${s.colSpan}`);
  const missing = dom.filter((d) => !fromExport.includes(d));
  console.log('DOM spans', dom.length, 'not in export', missing);
  await browser.close();
})();
