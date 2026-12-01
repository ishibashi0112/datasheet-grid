const L = require('./lib.cjs');
(async () => {
  for (const run of [1, 2]) {
    for (const q of ['', '?flat=1']) {
      const { browser, page, logs } = await L.open({ query: q });
      const r = await page.evaluate(async () => {
        const gr = window.__app.grid();
        const paint = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const t = async (fn) => { const s = performance.now(); fn(); await paint(); return Math.round(performance.now() - s); };
        const out = {};
        out.expandAll = await t(() => gr.expandAllTreeRows());
        out.collapseAll = await t(() => gr.collapseAllTreeRows());
        out.expandAll2 = await t(() => gr.expandAllTreeRows());
        out.filter1 = await t(() => gr.applyState({ filters: { globalText: '企' } }));
        out.filter2 = await t(() => gr.applyState({ filters: { globalText: '企画' } }));
        out.filterClear = await t(() => gr.applyState({ filters: { globalText: '' } }));
        out.sortBudget = await t(() => gr.applyState({ sort: [{ columnKey: 'budget', direction: 'desc' }] }));
        out.sortName = await t(() => gr.applyState({ sort: [{ columnKey: 'name', direction: 'asc' }] }));
        out.sortClear = await t(() => gr.applyState({ sort: [] }));
        // 1 セルの確定(applyRows)
        const rows = window.__app.rows();
        const i = rows.findIndex((r) => r.id === 'sales-d1-s1-t1');
        out.edit = await t(() => { const next = rows.slice(); next[i] = { ...rows[i], budget: 1 }; gr.applyRows(next); });
        return out;
      });
      console.log(`run${run} ${q || 'tree'}`, JSON.stringify(r));
      // 全体フィルターに 1 文字ずつ打つ(実際の入力)。キーから描画までの時間を Event Timing で
      await page.evaluate(() => { window.__ev = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'keydown' || e.name === 'input' || e.name === 'keypress') window.__ev.push(Math.round(e.duration)); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); });
      const gf = page.getByPlaceholder('グローバルフィルター');
      await gf.click();
      await page.keyboard.type('chiimu', { delay: 120 });
      await page.waitForTimeout(800);
      console.log(`   typing event durations(>=16ms)`, JSON.stringify(await page.evaluate(() => window.__ev)));
      await browser.close();
    }
  }
})();
