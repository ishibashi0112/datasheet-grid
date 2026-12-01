const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  for (const mode of ['applyRows', 'setRows']) for (const overlay of ['1', '0']) {
    const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&group=0&mode=${mode}&overlay=${overlay}`);
    const ev = (fn, arg) => page.evaluate(fn, arg);
    const row = (id) => ev((id) => { const g = window.__c2.grid(); const c = g.getChanges(); return null; }, id);
    out(`\n=== editor open during external update mode=${mode} overlay=${overlay}`);
    const c = await cell(page, 'TK1-P010000', 'countQty');
    await c.click();
    await page.keyboard.type('12');
    const editorOpen = await ev(() => !!document.querySelector('.ssg-cell-editor input, .ssg-editor input, input.ssg-cell-input, [data-ssg-editor] input') || document.activeElement?.tagName);
    out('editor?', editorOpen);
    // ほかの人: 帳簿数と担当とメモ
    await ev(() => window.__c2.server.otherEdit('TK1-P010000', { bookQty: 333, note: 'ほかの人のメモ' }));
    await page.waitForTimeout(300);
    out('still editing?', await ev(() => document.activeElement?.tagName + ' ' + (document.activeElement?.value ?? '')));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const res = await ev(() => { const g = window.__c2.grid(); const ch = g.getChanges(); const r = ch.rows[0]; return { changes: ch.rows.map(r => ({ k: r.rowKey, cols: r.columnKeys })), row: r && { countQty: r.row.countQty, bookQty: r.row.bookQty, note: r.row.note } }; });
    out('after commit', JSON.stringify(res));
    out('shown book/note', await (await cell(page, 'TK1-P010000', 'bookQty')).textContent(), await (await cell(page, 'TK1-P010000', 'note')).textContent());
    out(await checkMarks(page, 'x'));
    if (logs.length) out('logs', logs.join('\n'));
    await browser.close();
  }
})();
