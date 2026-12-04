const { open, ask, toolsSince } = require('./lib');
async function callWithConfirm(page, call, answer = '書く') {
  const start = await page.evaluate(() => window.__log.length);
  const r = await ask(page, '/call ' + JSON.stringify(call));
  if (r.dialog) {
    const summary = await page.getByTestId('confirm-summary').textContent();
    const confirmLog = await page.evaluate((s) => window.__log.slice(s).filter((e) => e.kind === 'confirm').map((e) => e.data), start);
    await page.getByRole('button', { name: answer }).click();
    for (let i = 0; i < 50; i++) { await page.waitForTimeout(200); const t = await toolsSince(page, start); if (t.length) return { summary, confirmLog, out: t[0].output }; }
  }
  return { summary: null, out: r.tools[0]?.output };
}
const val = (page, key, col) => page.evaluate(([key, col]) => {
  const i = window.__grid.getViewRowIndex(key);
  const d = window.__grid.getExportData({ rows: { start: i, count: 1 }, includeRowKeys: true });
  const ci = d.columns.findIndex((c) => c.key === col);
  return { key: d.rowKeys[0], value: d.rows[0][ci].value, type: typeof d.rows[0][ci].value };
}, [key, col]);
(async () => {
  const { browser, page, logs } = await open();
  // 1) 6 列に書く → summary は何列を出すか
  let r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: [
    { rowKey: 1, column: 'name', value: 'n1' }, { rowKey: 1, column: 'warehouse', value: '大阪' }, { rowKey: 1, column: 'stock', value: '1' },
    { rowKey: 1, column: 'price', value: '10' }, { rowKey: 1, column: 'status', value: '廃番' }, { rowKey: 2, column: 'name', value: 'n2' } ] } }, 'やめる');
  console.log('6cols(5 distinct) summary:', r.summary, JSON.stringify(r.out));
  // 2) 同じ値 → unchanged?(行 1 の在庫数 245)
  r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: [{ rowKey: 1, column: 'stock', value: '245' }, { rowKey: 1, column: 'warehouse', value: '東京' }] } });
  console.log('unchanged summary:', r.summary, JSON.stringify(r.out));
  console.log('rowsChange count so far', await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length));
  // 3) 読み取り専用だけ → confirm は出るか
  r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: [{ rowKey: 1, column: 'code', value: 'Z' }] } }, 'やめる');
  console.log('readonly only summary:', r.summary, JSON.stringify(r.out));
  // 4) 型: 文字の列へ真偽・配列・数
  r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: [
    { rowKey: 3, column: 'name', value: true }, { rowKey: 4, column: 'name', value: ['a', 'b'] }, { rowKey: 5, column: 'name', value: 42 },
    { rowKey: 6, column: 'stock', value: ['3'] }, { rowKey: 7, column: 'price', value: false }, { rowKey: 8, column: 'warehouse', value: 1 } ] } });
  console.log('types summary:', r.summary, JSON.stringify(r.out));
  for (const [k, c] of [[3, 'name'], [4, 'name'], [5, 'name'], [6, 'stock'], [7, 'price'], [8, 'warehouse']]) console.log('  ', k, c, JSON.stringify(await val(page, k, c)));
  const ch = await page.evaluate(() => window.__grid.getChanges().rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, row: { name: r.row.name, stock: r.row.stock, price: r.row.price, warehouse: r.row.warehouse } })));
  console.log('changes', JSON.stringify(ch));
  await page.screenshot({ path: '../shots/s7-types.png' });
  // 5) 501 セル
  const many = Array.from({ length: 501 }, (_, i) => ({ rowKey: i + 1, column: 'name', value: 'x' + i }));
  r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: many } }, 'やめる');
  console.log('501 cells:', r.summary, JSON.stringify(r.out));
  // 6) 空の edits
  r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: [] } }, 'やめる');
  console.log('empty edits:', r.summary, JSON.stringify(r.out));
  // 7) 入力の形が違う
  for (const input of [{}, { edits: 'abc' }, { edits: [{ rowKey: 1 }] }, '{"edits":[{"rowKey":1,"column":"name","value":"文字のJSON"}]}', 'not json']) {
    r = await callWithConfirm(page, { name: 'inventory_set_cells', input }, 'やめる');
    console.log('bad input', JSON.stringify(input).slice(0, 60), '=>', r.summary, JSON.stringify(r.out));
  }
  r = await callWithConfirm(page, { name: 'inventory_nope', input: {} });
  console.log('unknown tool =>', JSON.stringify(r.out));
  console.log(logs.join('\n'));
  await browser.close();
})();
