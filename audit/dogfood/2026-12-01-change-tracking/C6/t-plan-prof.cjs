// 出荷計画で 10 万セルを埋めた後の getChanges / revertChanges / 1 セル編集をプロファイル
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount } = L;
const cols = +(process.argv[2] ?? 20);
async function profile(page, label, fn) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  const r = await fn();
  const { profile } = await cdp.send('Profiler.stop');
  const byId = new Map(profile.nodes.map((nd) => [nd.id, nd]));
  const self = new Map();
  for (let k = 0; k < profile.samples.length; k++) { const cf = byId.get(profile.samples[k]).callFrame; const name = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber}:${cf.columnNumber}`; self.set(name, (self.get(name) || 0) + (profile.timeDeltas[k] || 0) / 1000); }
  console.log(`== ${label}`, JSON.stringify(r));
  [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log(v.toFixed(1).padStart(8), k));
  require('fs').writeFileSync(`prof-${label}.cpuprofile`, JSON.stringify(profile));
  await cdp.detach();
}
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?table=plan&track=1`, { width: 1400 });
  await installProbe(page);
  await page.evaluate((n) => navigator.clipboard.writeText(Array.from({ length: n }, (_, i) => 40 + i).join('\t')), cols);
  await cell(page, 'P-00001', 'd003').click();
  await page.keyboard.press(`${mod}+ArrowRight`);
  for (let i = 0; i < 55; i++) await page.keyboard.press('ArrowLeft');
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  await waitRowsCommit(page, c);
  const fh = page.locator('.ssg-fill-handle');
  for (let i = 0; i < 40; i++) { const bb = await fh.boundingBox(); if (bb && bb.x < 1300) break; await page.mouse.move(800, 400); await page.mouse.wheel(150, 0); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  const b = await fh.boundingBox();
  c = await rowsCount(page);
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  console.log('fill', JSON.stringify(await waitRowsCommit(page, c, 'pointerAt')));
  await page.waitForTimeout(1000);
  console.log('summary', JSON.stringify(await page.evaluate(() => window.__c6.summary)));
  await profile(page, 'getChanges', () => page.evaluate(() => { const s = performance.now(); const ch = window.__c6.grid.getChanges(); return { ms: Math.round(performance.now() - s), rows: ch.rowCount, cells: ch.cellCount }; }));
  // 1 セルの編集
  await page.evaluate(() => window.__c6.grid.setScrollPosition({ top: 0, left: 0 })); await page.waitForTimeout(300);
  await cell(page, 'P-00010', 'd004').click();
  await page.keyboard.type('5');
  c = await rowsCount(page);
  await profile(page, 'edit', async () => { await page.keyboard.press('Enter'); return waitRowsCommit(page, c); });
  c = await rowsCount(page);
  await profile(page, 'revert', async () => { await page.evaluate(() => { window.__probe.keyAt = performance.now(); window.__c6.grid.revertChanges(); }); return waitRowsCommit(page, c); });
  console.log(logs.join('\n'));
  await browser.close();
})();
