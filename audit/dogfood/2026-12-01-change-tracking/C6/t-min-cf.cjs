// 最小再現: 条件付き書式(データバー)の列がある表で、trackChanges だと 1 回の編集で min/max の集計が 2 回走る
const { chromium } = require('playwright');
const track = process.argv[2] ?? '1', rows = process.argv[3] ?? '1000000';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Debugger.enable');
  const scripts = [];
  cdp.on('Debugger.scriptParsed', (e) => { if (/assets\/.*\.js/.test(e.url)) scripts.push(e); });
  await page.goto(`http://localhost:5626/min.html?rows=${rows}&cols=6&cf=1&track=${track}${process.argv[4] ?? ""}`);
  await page.waitForSelector('.ssg-body-cell');
  // resolveConditionalFormatStats が呼ぶ集計の関数本体の位置を探す
  let bp = null;
  for (const s of scripts) {
    const { scriptSource } = await cdp.send('Debugger.getScriptSource', { scriptId: s.scriptId });
    const lines = scriptSource.split('\n');
    lines.forEach((L, ln) => { const m = /=\(e,l\)=>\{let r=l\.filter\(d=>\w+\(d\.conditionalFormat\)\)/.exec(L); if (m) bp = { scriptId: s.scriptId, lineNumber: ln, columnNumber: m.index + '=(e,l)=>{'.length }; });
  }
  if (!process.env.NOBP) await cdp.send('Debugger.setBreakpoint', { location: bp, condition: '(window.__cfCount=(window.__cfCount||0)+1, false)' });
  await page.evaluate(() => { window.__cfCount = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask' }); });
  const res = [];
  for (let i = 0; i < 5; i++) {
    await page.locator(`.ssg-body-row[data-row-key="R${i + 1}"] [data-ssg-col-key="c0"]`).first().click();
    await page.keyboard.type(String(500 + i));
    await page.evaluate(() => { window.__cfCount = 0; window.__lt = []; });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    res.push(await page.evaluate(() => ({ cf: window.__cfCount, longTaskMs: Math.round(window.__lt.reduce((a, b) => a + b, 0)) })));
  }
  console.log(`track=${track} rows=${rows} ${process.argv[4] ?? ""}`, JSON.stringify(res));
  await browser.close();
})();
