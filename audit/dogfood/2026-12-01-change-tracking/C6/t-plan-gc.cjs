const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch(`http://localhost:5626/?table=plan&track=1`);
  const tm = () => page.evaluate(() => { const ts = []; for (let i = 0; i < 3; i++) { const s = performance.now(); window.__c6.grid.getChanges(); ts.push(Math.round(performance.now() - s)); } return ts; });
  // a) 20 列(元は null)を applyRows で
  await page.evaluate(() => window.__c6.grid.applyRows((prev) => prev.map((r) => { const n = { ...r }; for (let d = 141; d <= 160; d++) n['d' + d] = 1; return n; })));
  await page.waitForTimeout(1000);
  console.log('applyRows d141-160 (null→1)', JSON.stringify(await page.evaluate(() => window.__c6.summary)), await tm());
  await page.evaluate(() => window.__c6.grid.markChangesSaved());
  // b) 20 列(元は数値)
  await page.evaluate(() => window.__c6.grid.applyRows((prev) => prev.map((r) => { const n = { ...r }; for (let d = 10; d < 30; d++) { const k = 'd' + String(d).padStart(3, '0'); n[k] = (n[k] ?? 0) + 1; } return n; })));
  await page.waitForTimeout(1000);
  console.log('applyRows d010-029 (num)', JSON.stringify(await page.evaluate(() => window.__c6.summary)), await tm());
  // オブジェクトの形
  console.log(await page.evaluate(() => { const ch = window.__c6.grid.getChanges(); const r = ch.rows[0]; return { keys: Object.keys(r.row).length, sample: Object.keys(r.row).slice(0, 6), colKeys: r.columnKeys.slice(0, 3) }; }));
  await browser.close();
})();
