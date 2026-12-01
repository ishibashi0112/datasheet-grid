// 最小再現: 親の再描画(グリッドの props は rowKeyGetter のインライン関数だけが変わる)で条件付き書式の集計が走るか
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:5626/min.html';
const qs = process.argv[3] || '';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Debugger.enable');
  const scripts = [];
  cdp.on('Debugger.scriptParsed', (e) => { if (/assets\/.*\.js/.test(e.url)) scripts.push(e); });
  await page.goto(`${base}?rows=1000000&cols=6&cf=1${qs}`);
  await page.waitForSelector('.ssg-body-cell');
  let bp = null;
  for (const s of scripts) {
    const { scriptSource } = await cdp.send('Debugger.getScriptSource', { scriptId: s.scriptId });
    scriptSource.split('\n').forEach((L, ln) => { const m = /=\(e,(\w)\)=>\{let r=\1\.filter\(d=>[\w$]+\(d\.conditionalFormat\)\)/.exec(L); if (m) bp = { scriptId: s.scriptId, lineNumber: ln, columnNumber: m.index + 8 }; });
  }
  if (process.env.NOBP) bp = null;
  if (!bp) { console.log('bp not set'); }
  else await cdp.send('Debugger.setBreakpoint', { location: bp, condition: '(window.__cfCount=(window.__cfCount||0)+1, false)' });
  await page.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask' }); });
  const res = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { window.__cfCount = 0; window.__lt = []; });
    await page.click('#rr');
    await page.waitForTimeout(1200);
    res.push(await page.evaluate(() => ({ cf: window.__cfCount, longTaskMs: Math.round(window.__lt.reduce((a, b) => a + b, 0)) })));
  }
  console.log(base, qs, JSON.stringify(res));
  await browser.close();
})();
