const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  const cons = [];
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') cons.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${process.argv[2] || 5766}/?export`);
  await page.waitForTimeout(800);
  const res = {};
  const ex = (o) => page.evaluate((o) => { const d = window.__grid.getExportData(o); return { cols: d.columns.map((c) => c.key ?? c.columnKey ?? c.title), rows: d.rows.length, rowKeys: d.rowKeys, first: d.rows[0], cellSpans: d.cellSpans }; }, o);
  res.view = await ex({ includeCellSpans: true });
  await page.getByRole('button', { name: 'ページ 2', exact: true }).click();
  await page.waitForTimeout(200);
  res.page2 = await ex({ scope: 'page', includeCellSpans: true, includeRowKeys: true });
  res.page2NoSpans = await ex({ scope: 'page' });
  res.page2Rows = await ex({ scope: 'page', includeCellSpans: true, includeRowKeys: true, rows: { start: 1, count: 4 } });
  res.csvPage = await page.evaluate(() => window.__grid.exportCsv({ scope: 'page' }));
  // 列を隠したとき(columnVisibility は無いので applyState の hiddenColumns があるか)
  res.state = await page.evaluate(() => Object.keys(window.__grid.getState()));
  console.log(JSON.stringify(res, null, 0).replace(/\],"/g, '],\n"'));
  console.log(cons.join('\n'));
  await browser.close();
})();
