const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + '?auto=0&fail=0&group=0&mode=applyRows&overlay=1');
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const K = 'TK1-P010000';
  const ch = () => ev(() => window.__c2.grid().getChanges().rows.map(r => ({ k: r.rowKey, cols: r.columnKeys, v: r.columnKeys.map(c => r.row[c]), o: r.columnKeys.map(c => r.original[c]) })));
  const c = await cell(page, K, 'countQty');
  await c.click(); await page.keyboard.type('231'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  // 外から 999(重ねるので画面は 231)。保存済みの値だけを 999 にしたい: row の値を 999 にした「送った内容」を作って渡す
  await ev((K) => window.__c2.server.otherEdit(K, { countQty: 999 }), K);
  await page.waitForTimeout(200);
  await ev((K) => {
    const g = window.__c2.grid();
    const r = g.getChanges().rows.find((x) => x.rowKey === K);
    g.markChangesSaved({ rows: [{ ...r, row: { ...r.row, countQty: 999 }, columnKeys: ['countQty'] }], rowCount: 1, cellCount: 1 });
  }, K);
  await page.waitForTimeout(200);
  out('after rebase:', JSON.stringify(await c.textContent()), JSON.stringify(await ch()), await c.getAttribute('aria-description'));
  await ev((K) => window.__c2.grid().revertChanges([K]), K);
  await page.waitForTimeout(200);
  out('after revert:', JSON.stringify(await c.textContent()), JSON.stringify(await ch()));
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
})();
