// 開いたときから差分のある 10 万行: 初めて比べる時間と「比べています…」・その間の表示(CPU を遅くして見る)
const { chromium } = require('playwright');
const { shot, sleep, BASE } = require('./lib.cjs');
(async () => {
  const rate = Number(process.env.RATE || 1);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const cdp = await context.newCDPSession(page);
  if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.addInitScript(() => {
    window.__bar = []; window.__lt = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
    const tick = () => {
      const t = document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '(no chip)';
      const n = document.querySelectorAll('.ssg-body-cell--unsaved').length;
      const s = t + ' | unsavedCellsInDOM=' + n;
      const last = window.__bar[window.__bar.length - 1];
      if (!last || last[1] !== s) window.__bar.push([Math.round(performance.now()), s]);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.goto(BASE + '?initial=imported&deco=' + (process.env.DECO || '200'));
  let shotDone = false;
  for (let i = 0; i < 400; i++) {
    const txt = await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '');
    if (/比べ/.test(txt) && !shotDone) { await shot(page, '10-comparing-r' + rate); shotDone = true; }
    if (/追加 4/.test(txt)) break;
    await sleep(30);
  }
  await sleep(500);
  const res = await page.evaluate(() => ({ bar: window.__bar, lt: window.__lt, nav: performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd }));
  console.log('rate', rate, JSON.stringify(res));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
