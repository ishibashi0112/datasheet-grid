const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
const raf2 = `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`;
(async () => {
  for (const track of ['1', '0']) {
    const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&latency=200,200&group=1&mode=applyRows&overlay=1&track=${track}`);
    const ev = (fn, arg) => page.evaluate(fn, arg);
    await page.evaluate(() => {
      window.__ev = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'keydown' || e.name === 'pointerdown' || e.name === 'click') window.__ev.push({ name: e.name, d: e.duration, p: e.processingEnd - e.processingStart }); }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
    });
    const res = { track };
    // 1 セルの編集の確定(Enter の keydown の Event Timing)
    const enterDur = [];
    for (let i = 0; i < 6; i++) {
      const c = await cell(page, `TK1-P01000${i}`, 'countQty');
      await c.click();
      await page.keyboard.type(String(10 + i));
      await page.evaluate(() => { window.__ev = []; });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const e = await page.evaluate(() => window.__ev.filter((x) => x.name === 'keydown'));
      enterDur.push(e.length ? Math.round(e[0].d) + '/' + Math.round(e[0].p) : '<16');
    }
    res.enterCommit = enterDur.join(' ');
    // 外からの更新 1 回(20 行の更新、overlay で getChanges を呼ぶ)
    const ticks = [];
    for (let i = 0; i < 6; i++) ticks.push(await ev(async (raf2) => { const t0 = performance.now(); window.__c2.server.tick(); await eval(raf2); return Math.round(performance.now() - t0); }, raf2));
    res.tick20 = ticks.join(' ');
    for (const n of [1000, 10000]) {
      // n 行を直す(applyRows = グリッドの変更)
      const seed = await ev(async ([n, raf2]) => { const g = window.__c2.grid(); const t0 = performance.now(); g.applyRows((prev) => prev.map((r, i) => (i < n ? { ...r, countQty: (r.countQty ?? r.bookQty) + 1 } : r))); await eval(raf2); return Math.round(performance.now() - t0); }, [n, raf2]);
      const gc = await ev(() => { const g = window.__c2.grid(); const t = []; let c; for (let i = 0; i < 5; i++) { const t0 = performance.now(); c = g.getChanges(); t.push(+(performance.now() - t0).toFixed(1)); } return { rows: c.rowCount, t }; });
      const tick = [];
      for (let i = 0; i < 3; i++) tick.push(await ev(async (raf2) => { const t0 = performance.now(); window.__c2.server.tick(); await eval(raf2); return Math.round(performance.now() - t0); }, raf2));
      const mark = await ev(async (raf2) => { const g = window.__c2.grid(); const ch = g.getChanges(); const t0 = performance.now(); g.markChangesSaved(ch); const t1 = performance.now(); await eval(raf2); return [+(t1 - t0).toFixed(1), Math.round(performance.now() - t0)]; }, raf2);
      // 直し直して revert
      await ev(async ([n, raf2]) => { const g = window.__c2.grid(); g.applyRows((prev) => prev.map((r, i) => (i < n ? { ...r, countQty: (r.countQty ?? 0) + 1 } : r))); await eval(raf2); }, [n, raf2]);
      const revert = await ev(async (raf2) => { const g = window.__c2.grid(); const t0 = performance.now(); g.revertChanges(); const t1 = performance.now(); await eval(raf2); return [+(t1 - t0).toFixed(1), Math.round(performance.now() - t0)]; }, raf2);
      res[`n${n}`] = { seed, getChanges: gc, tick20: tick.join(' '), markSaved: mark, revert };
    }
    // 1 セル編集の確定(10,000 行を直した後)
    await ev(async ([n, raf2]) => { const g = window.__c2.grid(); g.applyRows((prev) => prev.map((r, i) => (i < n ? { ...r, countQty: (r.countQty ?? 0) + 7 } : r))); await eval(raf2); }, [10000, raf2]);
    const enter2 = [];
    for (let i = 0; i < 4; i++) {
      const c = await cell(page, `TK1-P01000${i}`, 'note');
      await c.click();
      await page.keyboard.type('a');
      await page.evaluate(() => { window.__ev = []; });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const e = await page.evaluate(() => window.__ev.filter((x) => x.name === 'keydown'));
      enter2.push(e.length ? Math.round(e[0].d) + '/' + Math.round(e[0].p) : '<16');
    }
    res.enterCommitAfter10k = enter2.join(' ');
    res.heapMB = await ev(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
    out(JSON.stringify(res, null, 1));
    if (logs.length) out('logs', logs.join('\n'));
    await browser.close();
  }
})();
