const { open } = require('./lib.cjs');
(async () => {
  for (let round = 0; round < 2; round++) {
  const { browser, page } = await open('http://localhost:5622/?auto=0&group=1');
  const r = await page.evaluate(async () => {
    const g = window.__c2.grid();
    const out = {};
    for (const n of [0, 1, 1000, 10000, 50000]) {
      g.revertChanges(); await new Promise((r) => setTimeout(r, 300));
      if (n) g.applyRows((prev) => prev.map((r, i) => (i < n ? { ...r, countQty: r.bookQty + 1, note: 'x' } : r)));
      await new Promise((r) => setTimeout(r, 500));
      const t = [];
      let c;
      for (let i = 0; i < 7; i++) { const t0 = performance.now(); c = g.getChanges(); t.push(+(performance.now() - t0).toFixed(2)); }
      t.sort((a, b) => a - b);
      out[n] = { rows: c.rowCount, cells: c.cellCount, median: t[3], max: t[6] };
    }
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
  }
})();
