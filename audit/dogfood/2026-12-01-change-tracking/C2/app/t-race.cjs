const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  for (const mode of ['setRows', 'applyRows']) for (const patchCol of ['bookQty', 'countQty']) for (const overlay of ['1', '0']) {
    const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&group=0&mode=${mode}&overlay=${overlay}`);
    const ev = (fn, a) => page.evaluate(fn, a);
    const c = await cell(page, 'TK1-P010000', 'countQty');
    await c.click();
    await page.keyboard.type('42');
    // Enter の処理(グリッド)の直後、同じタスクでほかの人の更新が届く
    await ev((patchCol) => {
      window.addEventListener('keydown', (e) => { if (e.key === 'Enter') window.__c2.server.otherEdit('TK1-P010000', { [patchCol]: 555 }); }, { once: true });
    }, patchCol);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const r = await ev(() => { const g = window.__c2.grid(); const ch = g.getChanges(); return ch.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, countQty: r.row.countQty, bookQty: r.row.bookQty })); });
    out(`mode=${mode} patch=${patchCol} overlay=${overlay}: shown countQty=${await c.textContent()} bookQty=${await (await cell(page, 'TK1-P010000', 'bookQty')).textContent()} changes=${JSON.stringify(r)}`);
    const m = await checkMarks(page, 'race');
    if (m.problemCount) out(JSON.stringify(m));
    if (logs.length) out('logs', logs.join('\n'));
    await browser.close();
  }
})();
