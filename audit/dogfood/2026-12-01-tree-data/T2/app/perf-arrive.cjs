const { chromium } = require('playwright');
const path = require('path');
const query = process.argv[2];
const label = process.argv[3];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.addInitScript({ path: path.join(__dirname, 'perf-init.js') });
  await page.goto('http://localhost:5632/' + query);
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(1500);
  const R = { label };
  // 1 件届く × 6(押す)
  const adds = [];
  for (let i = 0; i < 6; i++) {
    const t0 = await page.evaluate(() => window.__mark());
    await page.click('[data-testid=add-one]');
    const r = await page.evaluate((t) => window.__settle(t, 300), t0);
    adds.push(r.eventMax);
  }
  R.addOneEvent = adds;
  if (!query.includes('flat=1')) { await page.click('[data-testid=expand-all]'); await page.waitForTimeout(800); }
  await page.click('[data-testid=arrive]');
  await page.waitForTimeout(1500);
  const sb = await page.evaluate(() => { const r = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: r.x + 400, y: r.y + 300 }; });
  await page.mouse.move(sb.x, sb.y);
  await page.evaluate(() => { const P = window.__perfLog; P.frames = []; let last = performance.now(); P.scrolling = true; const f = () => { const n = performance.now(); P.frames.push(n - last); last = n; if (P.scrolling) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const t0 = await page.evaluate(() => window.__mark());
  const arrBefore = await page.evaluate(() => window.__t2.arrivals.length);
  for (let i = 0; i < 300; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16); }
  const fr = await page.evaluate(([t, a0]) => { const P = window.__perfLog; P.scrolling = false; const f = P.frames.slice(1).sort((a, b) => a - b); const lo = P.loaf.filter((l) => l.start >= t); return { seconds: +((performance.now() - t) / 1000).toFixed(1), frames: f.length, p50: +f[Math.floor(f.length / 2)].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), max: +f[f.length - 1].toFixed(1), over100: f.filter((x) => x > 100).length, longFrames: lo.length, longFrameAvg: Math.round(lo.reduce((s, l) => s + l.dur, 0) / Math.max(1, lo.length)), arrivalsDuring: window.__t2.arrivals.length - a0, arrivalMs: window.__t2.arrivals.slice(a0).map(Math.round) }; }, [t0, arrBefore]);
  R.scrollWithArrivals = fr;
  console.log(JSON.stringify(R));
  await browser.close();
})();
