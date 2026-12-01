const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + (process.env.Q ?? '?auto=0&fail=0&latency=300,300&overlay=1'));
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // 7 行ごとに実棚数、11 行ごとにメモを直す(グリッドの変更として)
  await ev(() => window.__c2.grid().applyRows((prev) => prev.map((r, i) => (i % 7 === 0 ? { ...r, countQty: r.bookQty + 1, ...(i % 11 === 0 ? { note: 'メモ' + i } : {}) } : r))));
  await page.waitForTimeout(500);
  let bad = 0;
  const report = async (l) => { const m = await checkMarks(page, l); if (m.problemCount) { bad++; out(m); } return m; };
  out(await report('seed'));
  const body = page.locator('.ssg-body-viewport, .ssg-scroll-container, .ssg-body').first();
  const box = await page.locator('.ssg-root').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(60); await report('wheel ' + i); }
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(1200, 0); await page.waitForTimeout(60); await report('hwheel ' + i); }
  await page.mouse.wheel(-5000, 0);
  for (const r of [1234, 9999, 25000, 49999, 30000, 10]) { await ev((r) => window.__c2.grid().scrollToRow(r, { align: 'center' }), r); await page.waitForTimeout(250); await report('jump ' + r); }
  // 外からの更新を 5 回受けながら
  for (let i = 0; i < 5; i++) { await ev(() => window.__c2.server.tick()); await page.waitForTimeout(150); await page.mouse.wheel(0, 900); await page.waitForTimeout(80); await report('tick ' + i); }
  // 実棚数で並べ替え(ハンドルで)
  await ev(() => window.__c2.grid().applyState({ sort: [{ columnKey: 'countQty', direction: 'desc' }] }));
  await page.waitForTimeout(500);
  await report('sorted');
  await ev(() => window.__c2.grid().scrollToRow(0));
  await page.waitForTimeout(300);
  await report('sorted top');
  // 列フィルター(分類 = 金物)
  await ev(() => window.__c2.grid().applyState({ filters: { globalText: '', columnFilters: { category: { kind: 'set', values: ['金物'] } } } }));
  await page.waitForTimeout(500);
  await report('filtered');
  const all = await ev(() => window.__c2.grid().getChanges().rowCount);
  out('getChanges while filtered', all);
  out('state', JSON.stringify(await ev(() => { const s = window.__c2.grid().getState(); return { sort: s.sort, filters: s.filters }; })));
  await page.screenshot({ path: SHOTS + 'scroll-filtered.png' });
  out('bad', bad);
  out('logs', logs.join('\n'));
  await browser.close();
})();
