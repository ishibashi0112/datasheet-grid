// 大きな保存: 50,000 セル(Ctrl+Enter)+ 5,000 行を消す + 入力行で 5 行 → getChanges / 送る / markChangesSaved / applyRows(asSaved)
const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const url = process.argv[2];
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  const page = await context.newPage();
  const logs = []; page.on('console', (m) => { if (['warning', 'error'].includes(m.type())) logs.push(m.text()); }); page.on('pageerror', (e) => logs.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__e3 && window.__e3.grid());
  await sleep(1000);
  const ev = (fn, a) => page.evaluate(fn, a);
  for (let i = 0; i < 5; i++) { await ev(() => window.__e3.grid().focusNewRow()); await page.keyboard.type(`big-${i}`); await page.keyboard.press('Enter'); await sleep(100); }
  const noteCol = await ev(() => window.__e3.grid().getColIndex('note'));
  await ev((c) => { const g = window.__e3.grid(); g.selectRange({ start: { row: 0, col: c }, end: { row: 49999, col: c } }); g.focus(); }, noteCol);
  await page.keyboard.press('F2'); await page.keyboard.type('確認'); await page.keyboard.press('Control+Enter'); await sleep(500);
  await ev(() => { const rows = window.__e3.rows(); const del = new Set(rows.slice(60000, 65000).map((r) => r.id)); window.__e3.grid().applyRows(rows.filter((r) => !del.has(r.id))); });
  await sleep(500);
  const res = await ev(async () => {
    const g = window.__e3.grid(); const out = {};
    let t = performance.now(); const changes = g.getChanges(); out.getChangesMs = performance.now() - t;
    out.counts = { rows: changes.rowCount, cells: changes.cellCount, added: changes.addedCount, removed: changes.removedCount };
    t = performance.now(); g.markChangesSaved(changes); out.markSavedMs = performance.now() - t;
    const returned = new Map(changes.rows.map((c) => [c.rowKey, c.row]));
    for (const a of changes.added) returned.set(a.rowKey, { ...a.row, code: a.row.code.toUpperCase() });
    t = performance.now(); g.applyRows((prev) => prev.map((r) => returned.get(r.id) ?? r), { asSaved: true }); out.applyAsSavedCallMs = performance.now() - t;
    await new Promise((res) => requestAnimationFrame(() => { const ch = new MessageChannel(); ch.port1.onmessage = res; ch.port2.postMessage(null); }));
    out.applyAsSavedToFrameMs = performance.now() - t;
    const after = g.getChanges(); out.after = { rows: after.rowCount, added: after.addedCount, removed: after.removedCount };
    return out;
  });
  console.log(JSON.stringify(res), logs);
  await browser.close();
})();
