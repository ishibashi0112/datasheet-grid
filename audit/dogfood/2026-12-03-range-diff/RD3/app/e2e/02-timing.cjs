// 取り込み(10 万行を丸ごと差し替え)から比べ終えるまでの時間と、その間の長いタスク・バーの文字
const { open, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: process.env.Q || '' });
  await sleep(1500);
  await page.evaluate(() => {
    window.__lt = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: false });
    window.__bar = [];
    const tick = () => {
      const t = (document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '') + ' | ' + (document.querySelector('.ssg-root')?.textContent.match(/行 [\d,]+ \/ [\d,]+/)?.[0] ?? '');
      const last = window.__bar[window.__bar.length - 1];
      if (!last || last[1] !== t) window.__bar.push([Math.round(performance.now()), t]);
      requestAnimationFrame(tick);
    };
    tick();
  });
  const t0 = await page.evaluate(() => performance.now());
  await page.click('[data-testid=import-sample]');
  const mode = /track=(off|true)/.test(process.env.Q || '');
  if (mode) await page.waitForFunction(() => /行 100087/.test(document.querySelector('.ssg-root')?.textContent ?? ''), null, { timeout: 60000, polling: 50 });
  else await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 50 });
  await sleep(500);
  const res = await page.evaluate((t0) => ({ lt: window.__lt.map(([s, d]) => [s - Math.round(t0), d]), bar: window.__bar.map(([t, s]) => [t - Math.round(t0), s]), importAt: Math.round(window.__app.importAt - t0), events: window.__app.events.map((e) => [Math.round(e.t - t0), e.type]) }), t0);
  console.log(JSON.stringify(res));
  const errs = logs.filter((l) => !/vite|DevTools/.test(l));
  if (errs.length) console.log(errs.join('\n'));
  await browser.close();
})();
