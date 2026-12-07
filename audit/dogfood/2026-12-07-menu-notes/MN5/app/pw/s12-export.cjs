// getExportData({ includeNotes: true }) の notes の位置と中身
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup('');
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  // メモを 1 つ足し、行を 1 つ消し(メモつき)、列を並べ替え、絞り込み
  await L.rightClickCell(page, 'H-000013', 'count');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('件数のメモ');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  await L.rightClickCell(page, 'H-000002', 'store');
  await L.chooseMenu(page, '行を削除');
  await page.waitForTimeout(300);
  const check = async (label, opts) => {
    const r = await page.evaluate((opts) => {
      const d = window.__mn5.grid.getExportData({ includeNotes: true, ...opts });
      const notes = d.notes ?? [];
      const bad = [];
      const mine = window.__mn5.getNotes();
      const rows = window.__mn5.getRows();
      for (const n of notes) {
        const col = d.columns[n.col];
        const cellRow = d.rows[n.row];
        // 行キーは列から読めないので、日付+担当で元の行を探す
        const value = cellRow?.[n.col]?.value;
        bad.length < 5 && bad.push({ n, col: col?.key ?? col?.title, value });
      }
      return { rows: d.rows.length, cols: d.columns.length, notes: notes.length, sample: bad, colKeys: d.columns.slice(0, 6).map((c) => c.key ?? c.title) };
    }, opts);
    out(label, r);
  };
  await check('all', { scope: 'all' });
  await check('view(default)', {});
  // 書いたメモだけ(列の cellNote を除く)
  const written = await page.evaluate(() => { const d = window.__mn5.grid.getExportData({ includeNotes: true }); return d.notes.filter((n) => !/件数が 0 件/.test(n.text) || n.text.includes('\n')).map((n) => ({ ...n, col: d.columns[n.col]?.key, firstCell: d.rows[n.row]?.[0]?.value })); });
  out('written notes in export', written);
  // 行のキーも出して照らし合わせる
  const withKeys = await page.evaluate(() => { const d = window.__mn5.grid.getExportData({ includeNotes: true, includeRowKeys: true }); return { keys: !!d.rowKeys, sample: d.notes.filter((n) => !/^件数が 0 件です(記入漏れ?)$/.test(n.text)).map((n) => ({ rowKey: d.rowKeys?.[n.row], col: d.columns[n.col]?.key, text: n.text })) }; });
  out('with rowKeys', withKeys);
  out('notes state', (await L.notes(page)).map((n) => `${n.rowKey}/${n.columnKey}`));
  console.log('LOGS', logs.filter((l) => /^\[(warning|error)\]|pageerror/.test(l)).map((l) => l.slice(0, 200)).join('\n'));
  await browser.close();
})();
