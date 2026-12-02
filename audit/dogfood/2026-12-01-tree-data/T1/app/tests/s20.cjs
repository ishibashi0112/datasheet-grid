const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const r = await page.evaluate(async () => {
    const gr = window.__app.grid();
    const rows = window.__app.rows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    const depth = (r) => { let d = 0; let c = r; while (c.parentId) { c = byId.get(c.parentId); d++; } return d; };
    const parents = new Set(rows.map((r) => r.parentId));
    const closed = rows.filter((r) => parents.has(r.id) && depth(r) >= 2).map((r) => r.id);
    const s = performance.now();
    gr.applyState({ closedTreeRows: closed });
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    return { n: closed.length, ms: Math.round(performance.now() - s), got: gr.getState().closedTreeRows.length, visible: document.querySelector('.ssg-total-row')?.getAttribute('aria-rowindex') };
  });
  console.log('applyState で「部まで」', JSON.stringify(r));
  await L.check(page, 'applyState(部まで)');
  // 無いキー・子の無い行のキーを入れる
  const r2 = await page.evaluate(async () => {
    const gr = window.__app.grid();
    gr.applyState({ closedTreeRows: ['no-such-key', 'sales-d1-s1-t1', 'sales'] });
    await new Promise((res) => setTimeout(res, 300));
    return gr.getState().closedTreeRows;
  });
  console.log('無いキーと子の無い行のキー', JSON.stringify(r2));
  console.log(logs.join('\n'));
  await browser.close();
})();
