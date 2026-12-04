const { open, ask, toolsSince } = require('./lib');
async function callWithConfirm(page, call, answer = '書く') {
  const start = await page.evaluate(() => window.__log.length);
  const r = await ask(page, '/call ' + JSON.stringify(call));
  if (r.dialog) {
    const summary = await page.getByTestId('confirm-summary').textContent();
    await page.getByRole('button', { name: answer }).click();
    for (let i = 0; i < 50; i++) { await page.waitForTimeout(200); const t = await toolsSince(page, start); if (t.length) return { summary, out: t[0].output }; }
  }
  return { summary: null, out: r.tools[0]?.output };
}
const rowsOf = (page, ids) => page.evaluate((ids) => {
  const ch = window.__grid.getExportData({ scope: 'all', includeRowKeys: true });
  return null;
}, ids);
(async () => {
  const { browser, page, logs } = await open();
  const before = await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length);
  const edits = [
    { rowKey: 1, column: 'stock', value: '-5' },          // min 0
    { rowKey: 2, column: 'stock', value: '3.5' },         // integer
    { rowKey: 3, column: 'stock', value: 'abc' },         // 数でない
    { rowKey: 4, column: 'stock', value: '１２' },         // 全角
    { rowKey: 5, column: 'stock', value: 7 },             // 数
    { rowKey: 6, column: 'warehouse', value: '札幌' },     // 候補に無い
    { rowKey: 7, column: 'warehouse', value: 'osaka' },    // 値
    { rowKey: 8, column: 'warehouse', value: '名古屋' },    // 名前
    { rowKey: 9, column: 'code', value: 'X-1' },           // 読み取り専用
    { rowKey: 10, column: 'price', value: '１,２００' },     // 全角 + 区切り
    { rowKey: 11, column: 'price', value: '¥1,200' },      // 通貨
    { rowKey: 12, column: 'status', value: null },         // 空に
    { rowKey: 13, column: 'status', value: ['発注済み'] },   // 配列を単一選択へ
    { rowKey: 14, column: 'name', value: 123 },             // 数を文字列の列へ
    { rowKey: 15, column: 'stock', value: true },           // 真偽を数の列へ
    { rowKey: 16, column: 'name', value: '脚立 黒' },       // 同じ値?(16 の品名は?)
    { rowKey: '17', column: 'name', value: '文字のキー' },   // 行キーを文字で
    { rowKey: 99999, column: 'name', value: 'x' },          // 無い行
    { rowKey: 18, column: 'stock', value: '' },             // 空文字
    { rowKey: 19, column: 'stock', value: null },           // null
    { rowKey: 20, column: 'name', value: 'A' },
    { rowKey: 20, column: 'name', value: 'B' },              // 同じセルを 2 回
  ];
  const r = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits } });
  console.log('SUMMARY:', r.summary);
  console.log('OUT:', JSON.stringify(r.out, null, 1));
  const after = await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length);
  console.log('onRowsChange:', after - before);
  const data = await page.evaluate(() => {
    const d = window.__grid.getExportData({ includeRowKeys: true, rows: { start: 0, count: 20 } });
    return { cols: d.columns ?? d.headers, rows: d.rows, keys: d.rowKeys };
  });
  console.log('EXPORT cols', JSON.stringify(data.cols));
  data.rows.forEach((row, i) => console.log(data.keys?.[i], JSON.stringify(row)));
  const ch = await page.evaluate(() => { const c = window.__grid.getChanges(); return c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, vals: Object.fromEntries(r.columnKeys.map((k) => [k, r.row[k]])), orig: Object.fromEntries(r.columnKeys.map((k) => [k, r.original[k]])) })); });
  console.log('CHANGES', JSON.stringify(ch, null, 0));
  await page.screenshot({ path: '../shots/s6-mixed.png' });
  // 人が Ctrl+Z
  await page.locator('[role="gridcell"]').nth(30).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  const ch2 = await page.evaluate(() => window.__grid.getChanges().cellCount);
  console.log('after ctrl+z cellCount', ch2);
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(400);
  console.log('after ctrl+y cellCount', await page.evaluate(() => window.__grid.getChanges().cellCount));
  console.log(logs.join('\n'));
  await browser.close();
})();
