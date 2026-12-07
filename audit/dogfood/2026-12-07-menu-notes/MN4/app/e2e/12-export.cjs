const { open, waitLoaded } = require('./lib.cjs');
async function check(page, opts) {
  return page.evaluate((opts) => {
    const g = window.__app.gridRef.current;
    const data = g.getExportData({ includeNotes: true, includeRowKeys: true, ...opts });
    const notes = window.__app.getNotes();
    const colByKey = Object.fromEntries(window.__app.agentTools ? [] : []);
    const bad = [];
    const cellNoteOf = (row, key) => (key === 'creditLimit' && row?.[6]?.value === 0 ? '与信停止中(限度額 0 円)' : null);
    for (const n of data.notes ?? []) {
      const rowKey = data.rowKeys[n.row];
      const colKey = data.columns[n.col].key;
      const user = notes.find((x) => x.rowKey === rowKey && x.columnKey === colKey)?.text ?? null;
      const colNote = colKey === 'creditLimit' && data.rows[n.row][n.col].value === 0 ? '与信停止中(限度額 0 円)' : null;
      const expect = [colNote, user].filter(Boolean).join('\n');
      if (expect !== n.text) bad.push({ n, rowKey, colKey, expect });
    }
    // 出した行にあるはずのメモの数
    const keySet = new Set(data.rowKeys);
    const colSet = new Set(data.columns.map((c) => c.key));
    const expectedUser = notes.filter((x) => keySet.has(x.rowKey) && colSet.has(x.columnKey)).length;
    const exportedUser = (data.notes ?? []).filter((n) => notes.some((x) => x.rowKey === data.rowKeys[n.row] && x.columnKey === data.columns[n.col].key)).length;
    const unloadedNotes = notes.filter((x) => !keySet.has(x.rowKey)).length;
    return { rows: data.rows.length, notes: data.notes?.length, unloadedRows: data.unloadedRows, bad: bad.slice(0, 5), badCount: bad.length, expectedUser, exportedUser, notesOutside: unloadedNotes, firstNotes: (data.notes ?? []).slice(0, 3) };
  }, opts);
}
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(1500);
  console.log('1 先頭だけ読み込み:', JSON.stringify(await check(page, {})));
  await page.evaluate(() => window.__app.gridRef.current.scrollToRow(50000));
  await page.waitForTimeout(2000); await waitLoaded(page);
  console.log('2 50000 も読み込み:', JSON.stringify(await check(page, {})));
  console.log('3 rows {start: 49990, count: 30}:', JSON.stringify(await check(page, { rows: { start: 49990, count: 30 } })));
  console.log('4 rows {start: 0, count: 30}:', JSON.stringify(await check(page, { rows: { start: 0, count: 30 } })));
  // 選択の範囲
  await page.evaluate(() => window.__app.gridRef.current.selectRange({ start: { row: 49995, col: 1 }, end: { row: 50005, col: 7 } }));
  console.log('5 selection:', JSON.stringify(await check(page, { scope: 'selection' })));
  // 並べ替えた後
  await page.evaluate(() => window.__app.gridRef.current.applyState({ sort: [{ columnKey: 'creditLimit', direction: 'asc' }] }));
  await page.waitForTimeout(2000); await waitLoaded(page);
  console.log('6 与信の昇順の後:', JSON.stringify(await check(page, {})));
  // ボタン
  await page.click('[data-testid="export"]');
  console.log('7 画面の要約:', await page.textContent('[data-testid="export-summary"]'));
  console.log(logs.join('\n'));
  await browser.close();
})();
