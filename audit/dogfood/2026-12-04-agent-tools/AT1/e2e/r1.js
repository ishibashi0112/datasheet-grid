const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (!/DevTools|HMR|Fast Refresh/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:3681/repro', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__agentTools && window.__grid);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  console.log('R1 search side-channel');
  console.log(' set_view search 3831 ->', JSON.stringify(await ex('grid_set_view', { mode: 'replace', filters: [], sort: null, search: '3831', hide: [], show: [] })));
  console.log(' read_rows ->', JSON.stringify(await ex('grid_read_rows', { start: 0, count: 5, columns: null })));
  console.log(' read_rows cost ->', JSON.stringify(await ex('grid_read_rows', { start: 0, count: 5, columns: ['cost'] })));
  await ex('grid_set_view', { mode: 'replace', filters: [], sort: null, search: '', hide: [], show: [] });
  console.log('R2 confirm summary with 6 columns');
  console.log(' set_cells ->', JSON.stringify(await ex('grid_set_cells', { edits: [
    { rowKey: 1, column: 'name', value: 'x' }, { rowKey: 1, column: 'qty', value: '9' }, { rowKey: 1, column: 'status', value: '処理済み' },
    { rowKey: 1, column: 'a', value: 'A' }, { rowKey: 1, column: 'b', value: 'B' }, { rowKey: 1, column: 'c', value: 'C' } ] })));
  console.log(' summary ->', JSON.stringify(await page.evaluate(() => window.__summaries)));
  console.log('R3 JSON の数・真偽・配列が文字の列へそのまま');
  console.log(' set_cells ->', JSON.stringify(await ex('grid_set_cells', { edits: [{ rowKey: 2, column: 'name', value: 123 }, { rowKey: 3, column: 'name', value: true }, { rowKey: 4, column: 'name', value: ['p', 'q'] }, { rowKey: 5, column: 'qty', value: false }, { rowKey: 4, column: 'qty', value: '¥1,200' }] })));
  const changes = await page.evaluate(() => window.__grid.getChanges().rows.map((r) => ({ key: r.rowKey, cols: r.columnKeys, name: r.row.name, typeofName: typeof r.row.name, qty: r.row.qty, typeofQty: typeof r.row.qty })));
  console.log(' getChanges ->', JSON.stringify(changes));
  console.log(' invalid cells ->', JSON.stringify(await page.evaluate(() => window.__grid.getInvalidCells())));
  console.log(' read_rows (AI sees) ->', JSON.stringify(await ex('grid_read_rows', { start: 1, count: 2, columns: ['name', 'qty'] })), JSON.stringify(await ex('grid_read_rows', { start: 3, count: 2, columns: ['name', 'qty'] })));
  await page.screenshot({ path: '../shots/r1.png' });
  console.log('R4 書くと絞り込みから外れる行の読み飛ばし(maxRows 2)');
  await page.evaluate(() => window.__grid.markChangesSaved());
  console.log(' filter open ->', JSON.stringify(await ex('grid_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'equals', value: 'open', values: null, to: null }], sort: null, search: null, hide: [], show: [] })));
  let start = 0;
  for (let i = 0; i < 5; i++) {
    const read = await ex('grid_read_rows', { start, count: 2, columns: ['name', 'status'] });
    if (!read.rows.length) { console.log(' read empty', JSON.stringify(read)); break; }
    const w = await ex('grid_set_cells', { edits: read.rows.map((r) => ({ rowKey: r.key, column: 'status', value: 'done' })) });
    console.log(` read start ${start}: keys ${read.rows.map((r) => r.key)} more ${read.more} shown ${read.rowCounts.shown} -> ${JSON.stringify(w)}`);
    if (!read.more) break;
    start += read.rows.length;
  }
  console.log(' left open ->', JSON.stringify(await page.evaluate(() => window.__rows().filter((r) => r.status === 'open').map((r) => r.id))));
  console.log(logs.join('\n'));
  await browser.close();
})();
