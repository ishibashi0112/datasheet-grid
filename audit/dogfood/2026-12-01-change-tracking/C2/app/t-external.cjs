const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
async function scenario(name, q, body) {
  const { browser, page, logs } = await open(BASE + q);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const h = {
    page, ev,
    changes: () => ev(() => { const c = window.__c2.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.slice(0, 5).map(r => ({ k: r.rowKey, cols: r.columnKeys, row: Object.fromEntries(r.columnKeys.map(k => [k, r.row[k]])), orig: Object.fromEntries(r.columnKeys.map(k => [k, r.original[k]])) })) }; }),
    edit: async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(150); },
    shown: async (id, col) => (await cell(page, id, col)).textContent(),
    other: async (id, changes) => { await ev(([id, ch]) => window.__c2.server.otherEdit(id, ch), [id, changes]); await page.waitForTimeout(200); },
    marks: (l) => checkMarks(page, l),
    undo: async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(200); },
    redo: async () => { await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(200); },
    canUndo: () => ev(() => { const g = window.__c2.grid(); return g.getUndoRedoState ? g.getUndoRedoState() : { canUndo: g.canUndo?.(), canRedo: g.canRedo?.() }; }),
  };
  out(`\n=== ${name} (${q})`);
  try { await body(h); } catch (e) { out('ERROR', e.message); }
  if (logs.length) out('logs:', logs.join('\n'));
  await browser.close();
}
(async () => {
  const which = process.argv[2] ?? 'all';
  const K = 'TK1-P010000';
  if (which === 'all' || which === 'a') for (const mode of ['applyRows', 'setRows']) await scenario(`A overlay=0 ${mode}`, `?auto=0&fail=0&overlay=0&group=0&mode=${mode}`, async (h) => {
    await h.edit(K, 'countQty', '230');
    out('edited', JSON.stringify(await h.changes()));
    await h.other(K, { countQty: 999 });
    out('外 999 (保存済み null と違う):', await h.shown(K, 'countQty'), JSON.stringify(await h.changes()));
    out(await h.marks('A1'));
    await h.other(K, { countQty: null });
    out('外 null (保存済みと同じ):', JSON.stringify(await h.shown(K, 'countQty')), JSON.stringify(await h.changes()));
    out(await h.marks('A2'));
    await h.other(K, { countQty: 50 });
    out('外 50 その後:', await h.shown(K, 'countQty'), JSON.stringify(await h.changes()));
    out(await h.marks('A3'));
  });
  if (which === 'all' || which === 'b') for (const mode of ['applyRows', 'setRows']) await scenario(`B undo after external ${mode}`, `?auto=0&fail=0&overlay=1&group=0&mode=${mode}`, async (h) => {
    await h.edit(K, 'countQty', '230');
    await h.edit('TK1-P010001', 'countQty', '117');
    out('state', JSON.stringify(await h.canUndo()));
    await h.other(K, { bookQty: 1 });
    await h.other('TK1-P010005', { bookQty: 2, countQty: 3 });
    out('after external, undo state', JSON.stringify(await h.canUndo()));
    await h.undo();
    out('undo1:', await h.shown('TK1-P010001', 'countQty'), await h.shown(K, 'bookQty'), JSON.stringify(await h.changes()));
    out(await h.marks('B1'));
    await h.undo();
    out('undo2:', JSON.stringify(await h.shown(K, 'countQty')), await h.shown(K, 'bookQty'), await h.shown('TK1-P010005', 'countQty'), JSON.stringify(await h.changes()));
    out(await h.marks('B2'));
    await h.redo();
    out('redo:', await h.shown(K, 'countQty'), await h.shown(K, 'bookQty'), JSON.stringify(await h.changes()));
    out(await h.marks('B3'));
  });
  if (which === 'all' || which === 'c') await scenario('C undo of my edit after external overwrote same cell (applyRows, overlay=0)', `?auto=0&fail=0&overlay=0&group=0&mode=applyRows`, async (h) => {
    await h.edit(K, 'countQty', '230');
    await h.other(K, { countQty: 999 });
    out('after ext 999:', await h.shown(K, 'countQty'), JSON.stringify(await h.changes()));
    await h.undo();
    out('undo:', JSON.stringify(await h.shown(K, 'countQty')), JSON.stringify(await h.changes()));
    out(await h.marks('C1'));
    await h.redo();
    out('redo:', JSON.stringify(await h.shown(K, 'countQty')), JSON.stringify(await h.changes()));
    out(await h.marks('C2'));
  });
  if (which === 'all' || which === 'd') await scenario('D external delete / re-insert of unsaved row', `?auto=0&fail=0&overlay=1&group=0&mode=applyRows`, async (h) => {
    await h.edit('TK1-P010003', 'countQty', '5');
    await h.edit('TK1-P010004', 'countQty', '6');
    const saved = await h.ev(() => ({ ...window.__c2.server.rows.get('TK1-P010003') }));
    await h.ev(() => window.__c2.server.deleteRows(['TK1-P010003']));
    await h.page.waitForTimeout(300);
    out('after delete:', JSON.stringify(await h.changes()));
    out(await h.marks('D1'));
    await h.ev((r) => window.__c2.server.restoreRow(r), saved);
    await h.page.waitForTimeout(300);
    out('after re-insert (末尾):', JSON.stringify(await h.changes()));
    await h.undo();
    out('undo after delete/re-insert:', JSON.stringify(await h.changes()));
    await h.undo();
    out('undo2:', JSON.stringify(await h.changes()));
    out(await h.marks('D2'));
  });
})();
