const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&group=0`);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const ch = () => ev(() => window.__c2.grid().getChanges().rows.map(r => ({ k: r.rowKey, cols: r.columnKeys, v: r.columnKeys.map(c => r.row[c]) })));
  const edit = async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
  await edit('TK1-P010000', 'countQty', '10');
  await edit('TK1-P010001', 'countQty', '20');
  await edit('TK1-P010002', 'countQty', '30');
  // 1) setRows の後に markChangesSaved([key])(同じタスクで)
  await ev(() => { const c = window.__c2; c.setRows((p) => c.applyPatches(p, [{ id: 'TK1-P010000', changes: { countQty: 999 } }])); c.grid().markChangesSaved(['TK1-P010000']); });
  await page.waitForTimeout(200);
  out('setRows→mark([key]) same task:', JSON.stringify(await ch()));
  // 2) setRows の後、描いてから markChangesSaved([key])
  await ev(() => { const c = window.__c2; c.setRows((p) => c.applyPatches(p, [{ id: 'TK1-P010001', changes: { countQty: 888 } }])); });
  await page.waitForTimeout(200);
  await ev(() => window.__c2.grid().markChangesSaved(['TK1-P010001']));
  await page.waitForTimeout(200);
  out('setRows, render, mark([key]):', JSON.stringify(await ch()));
  // 3) mark([key]) → setRows(ドキュメントの順)
  await ev(() => { const c = window.__c2; c.grid().markChangesSaved(['TK1-P010002']); c.setRows((p) => c.applyPatches(p, [{ id: 'TK1-P010002', changes: { countQty: 777 } }])); });
  await page.waitForTimeout(200);
  out('mark([key]) → setRows:', JSON.stringify(await ch()));
  out(await checkMarks(page, 'order'));
  // revertItems の id
  await (await cell(page, 'TK1-P010000', 'countQty')).click();
  await edit('TK1-P010000', 'countQty', '1');
  await edit('TK1-P010000', 'note', 'x');
  out('revertItems ids', await ev(() => new Promise((res) => {
    // getContextMenuItems の引数を拾う手段が無いので DOM で
    res(null);
  })));
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
})();
