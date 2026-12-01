// 1 セルの編集の確定の時間を細かく。引数: track n prof(0/1)
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount, median } = L;
const track = process.argv[2] ?? '1', n = process.argv[3] ?? '1000000', prof = process.argv[4] === '1', table = process.argv[5] ?? 'sales', extra = process.argv[6] ?? '';
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=${track}&n=${n}&table=${table}${extra}`);
  await installProbe(page);
  await page.waitForTimeout(1500);
  const res = [];
  const firstKey = table === 'plan' ? 'P-00001' : 1000000;
  const keyAt = (i) => table === 'plan' ? `P-${String(i + 1).padStart(5, '0')}` : 1000000 + i;
  const col = table === 'plan' ? 'd010' : 'qty';
  let cdp;
  for (let i = 0; i < 7; i++) {
    await cell(page, keyAt(2 + i), col).click();
    await page.keyboard.type(String(300 + i));
    const c = await rowsCount(page);
    if (prof && i === 4) { cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); await cdp.send('Profiler.start'); }
    await page.keyboard.press('Enter');
    res.push(await waitRowsCommit(page, c));
    if (prof && i === 4) {
      const { profile } = await cdp.send('Profiler.stop');
      require('fs').writeFileSync(`edit-${track}.cpuprofile`, JSON.stringify(profile));
      // self time by function
      const byId = new Map(profile.nodes.map((nd) => [nd.id, nd]));
      const self = new Map();
      const dt = profile.timeDeltas; const samples = profile.samples;
      for (let k = 0; k < samples.length; k++) { const nd = byId.get(samples[k]); const cf = nd.callFrame; const name = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber}:${cf.columnNumber}`; self.set(name, (self.get(name) || 0) + (dt[k] || 0) / 1000); }
      console.log('TOP self (ms):'); [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(v.toFixed(1).padStart(8), k));
    }
    await page.waitForTimeout(250);
  }
  console.log(JSON.stringify(res));
  console.log('median toRowsChange', median(res.map((r) => r.toRowsChange)), 'toCommit', median(res.map((r) => r.toCommit)), 'toPaint', median(res.map((r) => r.toPaint)));
  console.log(logs.join('\n'));
  await browser.close();
})();
