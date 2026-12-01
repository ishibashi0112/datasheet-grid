const L = require('./lib.cjs');
(async () => {
  for (const track of ['1', '0']) for (let run = 0; run < 2; run++) {
    const { browser, page, logs } = await L.open({ query: '?track=' + track });
    const tsv = Array.from({ length: 3000 }, (_, i) => `${100 + i}\t${i % 50}`).join('\r\n');
    await L.clickCell(page, 'P-00001', 'price');
    await page.evaluate((t) => navigator.clipboard.writeText(t), tsv);
    const t0 = Date.now();
    await page.keyboard.press('Control+v');
    await page.waitForFunction(() => { const r = window.__app.getRows(); return r[2999].price === 3099; }, null, { polling: 'raf' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const paste = Date.now() - t0;
    const m = await page.evaluate(async () => {
      const g = window.__grid.current;
      const raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      let t = performance.now(); const ch = g.getChanges(); const gc = performance.now() - t;
      t = performance.now(); g.getChanges(); const gc2 = performance.now() - t;
      // スクロールのフレーム
      const sc = document.querySelector('.ssg-root .ssg-scroll, .ssg-root [data-ssg-scroll]') || [...document.querySelectorAll('.ssg-root *')].find((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible');
      const frames = [];
      let last = performance.now();
      for (let i = 0; i < 60; i++) {
        sc.scrollTop += 120;
        await new Promise((r) => requestAnimationFrame(r));
        const now = performance.now(); frames.push(now - last); last = now;
      }
      frames.sort((a, b) => a - b);
      t = performance.now(); g.revertChanges(); await raf2(); const rv = performance.now() - t;
      t = performance.now(); g.undo(); await raf2(); const un = performance.now() - t;
      const ch2 = g.getChanges();
      t = performance.now(); g.markChangesSaved(ch2); await raf2(); const ms = performance.now() - t;
      return { rows: ch.rowCount, cells: ch.cellCount, getChanges: gc.toFixed(1), getChanges2: gc2.toFixed(1), frameP50: frames[30].toFixed(1), frameP95: frames[57].toFixed(1), frameMax: frames[59].toFixed(1), revert: rv.toFixed(1), undo: un.toFixed(1), markSaved: ms.toFixed(1), heap: (performance.memory?.usedJSHeapSize / 1e6).toFixed(1) };
    });
    console.log(`track=${track} run=${run} paste3000x2=${paste}ms`, JSON.stringify(m));
    const errs = logs.filter((l) => l.includes('error') || l.includes('warn'));
    if (errs.length) console.log(errs);
    await browser.close();
  }
})();
