const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open({ query: process.env.Q || '' });
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await L.typeInto(page, 'P-00003', 'stock', '2');
  await L.typeInto(page, 'P-00004', 'stock', '3');
  const r = await page.evaluate(() => {
    const g = window.__grid.current;
    const ch = g.getChanges();
    g.markChangesSaved({ rows: [ch.rows[0]], rowCount: 999, cellCount: -1 });
    const a = g.getChanges().rows.map((r) => r.rowKey);
    // 行の写し(row を作り直した)を渡す
    const ch2 = g.getChanges();
    g.markChangesSaved({ rows: [{ ...ch2.rows[0], row: { ...ch2.rows[0].row } }], rowCount: 1, cellCount: 1 });
    const b = g.getChanges().rows.map((r) => r.rowKey);
    return { a, b };
  });
  console.log(JSON.stringify(r));
  await L.checkMarks(page, 'subset');
  await browser.close();
})();
