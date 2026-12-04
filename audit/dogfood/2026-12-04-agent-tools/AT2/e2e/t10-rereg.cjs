const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
const names = (page) => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name));
(async () => {
  for (const strict of ['0', '1']) {
    const { browser, page, logs } = await open(`http://localhost:5682/?confirm=0&strict=${strict}`);
    await page.evaluate(() => { window.__server.readFail = 'never'; });
    await sleep(800);
    logs.length = 0;
    for (let round = 0; round < 3; round++) {
      // each set_view hide/show changes columns -> new agent tools -> re-register
      for (let i = 0; i < 6; i++) {
        await call(page, 'orders_set_view', { mode: 'refine', filters: [], sort: null, search: null, hide: i % 2 ? [] : ['memo'], show: i % 2 ? ['memo'] : [] });
      }
      await sleep(500);
      const n = await names(page);
      console.log(`strict=${strict} round ${round}: tools ${n.length}`, J(n));
    }
    const warns = logs.filter((l) => l.includes('registerGridAgentTools')).map((l) => l.split('\n')[1]?.slice(0, 140));
    console.log(`  register warnings: ${warns.length}`, J(warns.slice(0, 4)));
    console.log('  get_view works', J((await call(page, 'orders_get_view', {})).view?.hidden));
    // quick column changes without awaiting (simulate a user dragging columns quickly)
    await page.evaluate(async () => {
      const g = window.__app.grid();
      for (let i = 0; i < 10; i++) {
        const st = g.getState();
        g.applyState({ columns: st.columns.map((c) => (c.key === 'memo' ? { ...c, visible: i % 2 === 1 } : c)) });
        await new Promise((r) => setTimeout(r, 5));
      }
    });
    await sleep(800);
    console.log('  after 10 rapid applyState column toggles: tools', (await names(page)).length);
    await browser.close();
  }
})();
