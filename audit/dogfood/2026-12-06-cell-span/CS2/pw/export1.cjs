const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const exp = async (label) => {
    const r = await page.evaluate(() => {
      const d = window.__grid.getExportData({ includeCellSpans: true, includeRowKeys: true });
      const cols = d.columns.map((c) => c.key);
      const spans = (d.cellSpans || []).map((s) => `${d.rowKeys[s.row]}/${cols[s.col]} ${s.rowSpan}x${s.colSpan}`);
      // 画面の結合と比べる
      const screen = [...document.querySelectorAll('.ssg-body-cell--spanned')].map((el) => `${el.closest('[data-row-key]').getAttribute('data-row-key')}/${el.getAttribute('data-ssg-col-key')} ${el.getAttribute('aria-rowspan') || 1}x${el.getAttribute('aria-colspan') || 1}`);
      return { cols: cols.join(','), n: d.rows.length, spans, screen };
    });
    const screenSet = new Set(r.screen);
    const missing = r.screen.filter((s) => !r.spans.includes(s));
    console.log(label, 'cols=', r.cols, 'rows=', r.n, 'spans=', r.spans.length);
    console.log('   first spans', r.spans.slice(0, 8).join(' | '));
    console.log('   on screen but not in export:', missing.join(' | ') || '-');
  };
  await exp('base');
  const csv = await page.evaluate(() => window.__grid.exportCsv().split('\n').slice(0, 8).join('\n'));
  console.log(csv);
  await page.click('[data-testid=hide-wed]'); await page.waitForTimeout(300);
  await exp('hide wed');
  await page.click('[data-testid=hide-wed]'); await page.waitForTimeout(300);
  await page.click('[data-testid=pin-sun]'); await page.waitForTimeout(300);
  await exp('pin sun');
  await page.click('[data-testid=pin-sun]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'name', direction: 'desc' }] })); await page.waitForTimeout(300);
  await exp('sort name desc');
  await page.evaluate(() => window.__grid.applyState({ sort: [], filters: { globalText: 'Trip' } })); await page.waitForTimeout(600);
  await exp('filter Trip');
  const sel = await page.evaluate(() => { const d = window.__grid.getExportData({ includeCellSpans: true, scope: 'view', rows: { start: 2, count: 4 }, includeRowKeys: true }); return { keys: d.rowKeys, spans: d.cellSpans }; });
  console.log('rows {2,4}', JSON.stringify(sel));
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
