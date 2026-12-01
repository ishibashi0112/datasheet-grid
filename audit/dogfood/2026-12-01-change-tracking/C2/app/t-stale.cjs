const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
async function run(name, q, body) {
  const { browser, page, logs } = await open(BASE + q);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const h = { page, ev,
    ch: () => ev(() => window.__c2.grid().getChanges().rows.map(r => ({ k: r.rowKey, cols: r.columnKeys, v: r.columnKeys.map(c => r.row[c]), o: r.columnKeys.map(c => r.original[c]) }))),
    edit: async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); },
    shown: async (id, col) => JSON.stringify(await (await cell(page, id, col)).textContent()),
    srv: (id, col) => ev(([id, col]) => window.__c2.server.rows.get(id)[col], [id, col]),
    tip: async (id, col) => (await (await cell(page, id, col)).getAttribute('aria-description')),
  };
  out(`\n=== ${name}`);
  await body(h);
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
}
(async () => {
  const K = 'TK1-P010000';
  for (const overlay of ['1', '0']) await run(`revert after other person wrote same cell (overlay=${overlay})`, `?auto=0&fail=0&group=0&mode=applyRows&overlay=${overlay}`, async (h) => {
    await h.edit(K, 'countQty', '230');
    await h.edit(K, 'countQty', '231');
    await h.ev((K) => window.__c2.server.otherEdit(K, { countQty: 999, bookQty: 400 }), K);
    await h.page.waitForTimeout(200);
    out('after other wrote 999: shown', await h.shown(K, 'countQty'), 'book', await h.shown(K, 'bookQty'), JSON.stringify(await h.ch()), 'desc', await h.tip(K, 'countQty'));
    await h.ev((K) => window.__c2.grid().revertChanges([K]), K);
    await h.page.waitForTimeout(200);
    out('after revertChanges: shown', await h.shown(K, 'countQty'), 'book', await h.shown(K, 'bookQty'), 'server', await h.srv(K, 'countQty'), JSON.stringify(await h.ch()));
    await (await cell(h.page, 'TK1-P010003', 'name')).click();
    await h.page.keyboard.press('Control+z');
    await h.page.waitForTimeout(200);
    out('undo revert: shown', await h.shown(K, 'countQty'), 'book', await h.shown(K, 'bookQty'), JSON.stringify(await h.ch()));
  });
  for (const overlay of ['1', '0']) await run(`other person writes same cell while my save is in flight (overlay=${overlay}, echo=0)`, `?auto=0&fail=0&group=0&mode=applyRows&overlay=${overlay}&latency=1200,1200&echo=0`, async (h) => {
    await h.edit(K, 'countQty', '10');
    await h.page.getByRole('button', { name: /保存\(/ }).click();
    await h.page.waitForTimeout(800); // サーバーが 10 を書いた後(600ms)
    await h.ev((K) => window.__c2.server.otherEdit(K, { countQty: 999 }), K);
    await h.page.waitForTimeout(1000); // 応答の後
    out('status', await h.page.getByTestId('status').innerText());
    out('shown', await h.shown(K, 'countQty'), 'server', await h.srv(K, 'countQty'), JSON.stringify(await h.ch()), 'desc', await h.tip(K, 'countQty'));
  });
})();
