const { open } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForFunction(() => window.__agentTools);
  // confirm なしで動かすため grid の setCellValues は使わず、道具を使う(ダイアログは自動で「書く」)
  page.on('console', () => {});
  const autoYes = setInterval(async () => { try { if (await page.locator('[role="dialog"][aria-modal="true"]').count()) await page.getByRole('button', { name: '書く' }).click(); } catch {} }, 100);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  let r = await ex('inventory_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'equals', value: '要発注', values: null, to: null }], sort: null, search: null, hide: [], show: [] });
  console.log('filter low:', JSON.stringify(r));
  // 50 行ずつ「読む → 書く」を繰り返す AI
  let start = 0, total = 0, rounds = 0;
  const seen = new Set();
  while (rounds < 10) {
    rounds++;
    const read = await ex('inventory_read_rows', { start, count: 50, columns: ['code', 'status'] });
    if (!read.rows.length) break;
    read.rows.forEach((row) => seen.add(row.key));
    const w = await ex('inventory_set_cells', { edits: read.rows.map((row) => ({ rowKey: row.key, column: 'status', value: '発注済み' })) });
    total += w.written;
    console.log(`round ${rounds}: start ${start} read ${read.rows.length} more ${read.more} shown ${read.rowCounts.shown} -> written ${w.written}`);
    if (!read.more) break;
    start += read.rows.length;
  }
  const after = await ex('inventory_get_view', {});
  console.log('written total', total, 'still low (shown):', after.rowCounts.shown);
  clearInterval(autoYes);
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
