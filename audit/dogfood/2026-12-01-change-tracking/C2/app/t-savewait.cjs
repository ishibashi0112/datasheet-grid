const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
async function scenario(name, q, body) {
  const { browser, page, logs } = await open(BASE + q);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const h = {
    page, ev,
    changes: () => ev(() => { const c = window.__c2.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.slice(0, 6).map(r => ({ k: r.rowKey, cols: r.columnKeys, row: Object.fromEntries(r.columnKeys.map(k => [k, r.row[k]])), orig: Object.fromEntries(r.columnKeys.map(k => [k, r.original[k]])) })) }; }),
    edit: async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); },
    shown: async (id, col) => (await cell(page, id, col)).textContent(),
    marks: (l) => checkMarks(page, l),
    server: (id) => ev((id) => { const r = window.__c2.server.rows.get(id); return r && { countQty: r.countQty, note: r.note, location: r.location }; }, id),
  };
  out(`\n=== ${name} (${q})`);
  try { await body(h); } catch (e) { out('ERROR', e.stack); }
  if (logs.length) out('logs:', logs.join('\n'));
  await browser.close();
}
(async () => {
  for (const overlay of ['1', '0']) await scenario(`save then re-edit during wait overlay=${overlay}`, `?auto=0&fail=0&latency=1500,1500&group=0&overlay=${overlay}`, async (h) => {
    await h.edit('TK1-P010000', 'countQty', '10');
    await h.edit('TK1-P010001', 'countQty', '20');
    await h.edit('TK1-P010002', 'countQty', '30');
    await h.page.getByRole('button', { name: /保存\(/ }).click();
    await h.page.waitForTimeout(100);
    // 待つ間に: 同じセルを打ち直す / 別のセル / 元に戻す
    await h.edit('TK1-P010000', 'countQty', '11');
    await h.edit('TK1-P010005', 'countQty', '50');
    await h.page.keyboard.press('Escape');
    await h.page.waitForTimeout(1000); // echo 到着(750ms)の後
    out('mid (after echo):', await h.shown('TK1-P010000', 'countQty'), JSON.stringify(await h.changes()));
    await h.page.waitForTimeout(1200);
    out('status', await h.page.getByTestId('status').innerText());
    out('after save:', await h.shown('TK1-P010000', 'countQty'), JSON.stringify(await h.changes()));
    out('server P010000', JSON.stringify(await h.server('TK1-P010000')));
    out(await h.marks('after'));
  });
  await scenario('save failure keeps marks, then resave', `?auto=0&fail=1&latency=300,300&group=0`, async (h) => {
    await h.edit('TK1-P010000', 'countQty', '10');
    await h.edit('TK1-P010001', 'countQty', '20');
    await h.page.getByRole('button', { name: /保存\(/ }).click();
    await h.page.waitForTimeout(800);
    out('status', await h.page.getByTestId('status').innerText());
    out('after fail:', JSON.stringify(await h.changes()));
    out(await h.marks('fail'));
    await h.ev(() => { window.__c2.server.failRate = 0; });
    await h.edit('TK1-P010001', 'countQty', '21');
    await h.page.getByRole('button', { name: /保存\(/ }).click();
    await h.page.waitForTimeout(800);
    out('status', await h.page.getByTestId('status').innerText());
    out('after resave:', JSON.stringify(await h.changes()), JSON.stringify(await h.server('TK1-P010001')));
    out(await h.marks('resave'));
  });
  await scenario('note normalized by server (trim) and Japanese typing via F2', `?auto=0&fail=0&latency=300,300&group=0`, async (h) => {
    const c = await cell(h.page, 'TK1-P010000', 'note');
    await c.click();
    await h.page.keyboard.press('F2');
    await h.page.keyboard.type('  箱つぶれ 2 個  ');
    await h.page.keyboard.press('Enter');
    await h.page.waitForTimeout(150);
    out('before save', JSON.stringify(await h.changes()));
    await h.page.getByRole('button', { name: /保存\(/ }).click();
    await h.page.waitForTimeout(800);
    out('after save', JSON.stringify(await h.shown('TK1-P010000', 'note')), JSON.stringify(await h.changes()));
    await h.page.keyboard.press('Control+z');
    await h.page.waitForTimeout(200);
    out('after undo', JSON.stringify(await h.shown('TK1-P010000', 'note')), JSON.stringify(await h.changes()));
  });
})();
