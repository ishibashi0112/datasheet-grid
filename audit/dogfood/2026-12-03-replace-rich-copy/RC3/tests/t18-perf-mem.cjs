// 本番: 10 万セルのすべて置換・元に戻す・コピーの時間とヒープ
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  const heap = async (label) => { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); console.log(`heap ${label}: ${(h.usedSize / 1048576).toFixed(1)} MB`); };
  await heap('initial');
  await L.openReplace(page, '色は', 'カラー:', '[data-row-key="1"] [data-ssg-col-key="name"]');
  await heap('find open (10000+ hits)');
  await page.evaluate(() => { window.__gaps = { max: 0, last: performance.now(), over50: 0, stop: false }; const tick = () => { const n = performance.now(); const g = n - window.__gaps.last; if (g > window.__gaps.max) window.__gaps.max = g; if (g > 50) window.__gaps.over50++; window.__gaps.last = n; if (!window.__gaps.stop) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const r = await L.clickReplaceAll(page);
  const g = await page.evaluate(() => { window.__gaps.stop = true; return window.__gaps; });
  console.log('replaceAll 100k cells:', r, 'max frame gap', Math.round(g.max), 'gaps>50ms', g.over50);
  await page.waitForTimeout(1500);
  await heap('after replaceAll');
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__u0 = performance.now(); });
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => window.__rc3.rowsChangeLog.length > 0);
  console.log('undo ms', await page.evaluate(() => Math.round(window.__rc3.rowsChangeLog[0].at - window.__u0)));
  await page.waitForTimeout(1000);
  await heap('after undo');
  // 全部の行を選んでコピー(Ctrl+A)
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(500);
  console.log('bottom', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent));
  await L.clearClipboard(page);
  await page.evaluate(() => { window.__c0 = performance.now(); window.__gaps = { max: 0, last: performance.now(), stop: false }; const tick = () => { const n = performance.now(); const g = n - window.__gaps.last; if (g > window.__gaps.max) window.__gaps.max = g; window.__gaps.last = n; if (!window.__gaps.stop) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await page.keyboard.press('Control+c');
  const t = await page.evaluate(async () => { for (let i = 0; i < 3000; i++) { const t = await navigator.clipboard.readText(); if (t !== '__empty__') return Math.round(performance.now() - window.__c0); await new Promise((r) => setTimeout(r, 10)); } return -1; });
  const g2 = await page.evaluate(() => { window.__gaps.stop = true; return Math.round(window.__gaps.max); });
  const clip = await L.readClipboard(page);
  console.log(`Ctrl+A copy: ready ${t}ms, max frame gap ${g2}ms, types ${Object.keys(clip)}, tsv ${(clip['text/plain'].length / 1048576).toFixed(1)}MB lines ${clip['text/plain'].split('\n').length}, first: ${clip['text/plain'].slice(0, 60)}`);
  await heap('after copy all');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
