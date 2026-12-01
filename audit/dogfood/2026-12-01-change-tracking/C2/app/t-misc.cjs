const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
const raf2 = `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`;
(async () => {
  {
    const { browser, page, logs } = await open(BASE + '?auto=0&fail=0&group=0&mode=applyRows&overlay=0');
    const ev = (fn, a) => page.evaluate(fn, a);
    const edit = async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
    await edit('TK1-P010000', 'countQty', '5');
    await edit('TK1-P010001', 'countQty', '6');
    out('status', await page.getByTestId('status').innerText());
    // 外の値 = 保存済み(null)で印が消えたとき onChangesChange が呼ばれるか
    await ev(() => window.__c2.server.otherEdit('TK1-P010001', { countQty: null }));
    await page.waitForTimeout(200);
    out('status after external == saved', await page.getByTestId('status').innerText(), 'chip', await page.locator('.ssg-bar-chip--unsaved').textContent().catch(() => null));
    // 消された行を元に戻すで戻すか
    const before = await ev(() => window.__c2.grid().getRowCount?.() ?? document.querySelector('.ssg-bar-chip')?.textContent);
    await ev(() => window.__c2.server.deleteRows(['TK1-P010000']));
    await page.waitForTimeout(200);
    await (await cell(page, 'TK1-P010003', 'name')).click();
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    out('after delete + undo: P010000 present?', await (await cell(page, 'TK1-P010000', 'countQty')).count(), 'chip', await page.locator('.ssg-bar-chip').first().textContent(), JSON.stringify(await ev(() => window.__c2.grid().getChanges().rows.map(r => r.rowKey))));
    if (logs.length) out('logs', logs.join('\n'));
    await browser.close();
  }
  // onChangesChange の回数(件数が変わらない外からの更新で呼ばれないか)
  {
    const { browser, page } = await open(BASE + '?auto=0&fail=0&group=1&mode=applyRows&overlay=1');
    const ev = (fn, a) => page.evaluate(fn, a);
    await ev(() => window.__c2.grid().applyRows((p) => p.map((r, i) => (i < 100 ? { ...r, countQty: 1 } : r))));
    await page.waitForTimeout(300);
    // 数える: React の commit を数えるのは難しいので、status の要素の変化を MutationObserver で
    await ev(() => { window.__mut = 0; new MutationObserver(() => window.__mut++).observe(document.querySelector('[data-testid=status]'), { childList: true, subtree: true, characterData: true }); });
    for (let i = 0; i < 5; i++) { await ev(() => window.__c2.server.tick()); await page.waitForTimeout(150); }
    out('status mutations during 5 ticks (count unchanged):', await ev(() => window.__mut));
    // 全件の取り直し(50,000 行を新しいオブジェクトで差し替え)の時間
    for (const n of [0, 10000]) {
      await ev(async ([n, raf2]) => { const g = window.__c2.grid(); g.revertChanges(); await eval(raf2); if (n) g.applyRows((p) => p.map((r, i) => (i < n ? { ...r, countQty: 1 } : r))); await eval(raf2); }, [n, raf2]);
      const t = [];
      for (let i = 0; i < 3; i++) t.push(await ev(async (raf2) => { const t0 = performance.now(); const srv = window.__c2.server; const g = window.__c2.grid(); const keep = new Map(g.getChanges().rows.map((r) => [r.rowKey, r])); g.applyRows(() => [...srv.rows.values()].map((r) => { const k = keep.get(r.id); if (!k) return { ...r }; const n = { ...r }; for (const c of k.columnKeys) n[c] = k.row[c]; return n; }), { undoable: false }); await eval(raf2); return Math.round(performance.now() - t0); }, raf2));
      out(`full refetch with ${n} unsaved rows (track on):`, t.join(' '), 'ms', 'unsaved after', await ev(() => window.__c2.grid().getChanges().rowCount));
    }
    await browser.close();
  }
  {
    const { browser, page } = await open(BASE + '?auto=0&fail=0&group=1&mode=applyRows&overlay=1&track=0');
    const ev = (fn, a) => page.evaluate(fn, a);
    const t = [];
    for (let i = 0; i < 3; i++) t.push(await ev(async (raf2) => { const t0 = performance.now(); const srv = window.__c2.server; const g = window.__c2.grid(); g.applyRows(() => [...srv.rows.values()].map((r) => ({ ...r })), { undoable: false }); await eval(raf2); return Math.round(performance.now() - t0); }, raf2));
    out('full refetch (track off):', t.join(' '), 'ms');
    await browser.close();
  }
})();
