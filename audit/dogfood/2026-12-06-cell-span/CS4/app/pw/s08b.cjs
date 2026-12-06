const L = require('./lib.cjs');
const X = require('./xlsxcheck.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  // 全体フィルターの欄に打つ
  const box = page.locator('.invoice-grid input[placeholder="グローバルフィルター"]');
  await box.click();
  await page.keyboard.type('C-01');
  await page.waitForTimeout(800);
  const res = await page.evaluate(async () => {
    const g = window.__app.grid();
    const d = g.getExportData({ includeCellSpans: true, includeRowKeys: true });
    return { n: d.rows.length, spans: d.cellSpans.length, keys: d.rowKeys.slice(0, 12), sp: d.cellSpans.slice(0, 6), b64: await window.__app.exportXlsx({}) };
  });
  console.log('filter C-01 rows', res.n, 'spans', res.spans, res.keys, JSON.stringify(res.sp));
  await page.screenshot({ path: __dirname + '/shots/08b_filter.png' });
  // 「小計」の行の品目だけで絞る(列フィルター)→ 結合は?
  await box.fill('');
  await page.waitForTimeout(500);
  // 単位を隠したときの xlsx の小計の行
  await page.getByLabel('単位を隠す').check();
  await page.waitForTimeout(400);
  const b64 = await page.evaluate(() => window.__app.exportXlsx({}));
  const x = await X.readXlsx(b64);
  console.log('unit hidden xlsx row 1-4', JSON.stringify(x.values.slice(0, 4)), 'merges', x.merges.slice(0, 4));
  const a = await L.showCell(page, 'INV-2026-0001-S', 'itemCode', 'start');
  await page.screenshot({ path: __dirname + '/shots/08b_unit_hidden.png', clip: { x: 0, y: 140, width: 1100, height: 300 } });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
