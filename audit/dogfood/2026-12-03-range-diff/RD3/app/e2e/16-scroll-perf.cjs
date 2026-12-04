// 範囲の飾り 0 / 200 / 1,501 個で縦と横のスクロールの速さ(本番)。飾りの多い所(先頭付近)をスクロールする。
const { open, sleep } = require('./lib.cjs');
(async () => {
  const deco = process.env.DECO || 'none';
  const { browser, page, logs } = await open({ query: `?initial=imported&deco=${deco}` + (process.env.EXTRA || '') });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(1500);
  await page.mouse.move(700, 500);
  await page.evaluate(() => {
    window.__frames = []; window.__lt = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask' });
    let last = performance.now();
    const tick = (t) => { window.__frames.push(t - last); last = t; if (!window.__stop) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const t0 = Date.now();
  for (let i = 0; i < 80; i++) { await page.mouse.wheel(0, 400); await sleep(16); }
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(300, 0); await sleep(16); }
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(-300, 0); await sleep(16); }
  await sleep(300);
  const r = await page.evaluate(() => {
    window.__stop = true;
    const f = window.__frames.slice(2).sort((a, b) => a - b);
    const p = (q) => Math.round(f[Math.floor(f.length * q)] * 10) / 10;
    return { frames: f.length, p50: p(0.5), p95: p(0.95), max: Math.round(f[f.length - 1]), over50: f.filter((x) => x > 50).length, longtasks: window.__lt.length, ltSum: window.__lt.reduce((a, b) => a + b, 0), decoInDom: document.querySelectorAll('.ssg-range-decoration').length, top: window.__app.grid().getScrollPosition() };
  });
  console.log(deco, 'wall', Date.now() - t0, JSON.stringify(r));
  await browser.close();
})();
