const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const r = await page.evaluate(() => {
    const g = window.__t2.grid();
    let t = performance.now();
    const s = g.getState();
    const ms = performance.now() - t;
    const json = JSON.stringify(s);
    // applyState で同じ状態を入れ直し → 何も変わらないこと
    t = performance.now();
    g.applyState(s);
    const applyMs = performance.now() - t;
    return { getStateMs: +ms.toFixed(1), applyMs: +applyMs.toFixed(1), closed: s.closedTreeRows.length, jsonKB: Math.round(json.length / 1024) };
  });
  await L.settle(page, 300);
  await L.verify(page, {}, 'after applyState(getState())');
  // 1 件届いた後に getState の閉じた行に新しい行が入るか(フォルダが届いたら?)
  console.log(JSON.stringify(r));
  await browser.close();
})();
