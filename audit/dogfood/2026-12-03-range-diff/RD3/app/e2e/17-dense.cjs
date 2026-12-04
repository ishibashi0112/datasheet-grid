// 密な飾り(画面に数百): 描く時間・スクロール・編集の時間・見た目
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const deco = process.env.DECO || 'dense';
  const { browser, page, logs } = await open({ query: `?initial=imported&deco=${deco}` });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(1500);
  console.log(deco, 'deco in DOM', await page.locator('.ssg-range-decoration').count(), 'labels', await page.locator('.ssg-range-decoration-label').count());
  if (process.env.SHOT) await shot(page, '17-dense');
  // 編集 5 回(件数が変わるまで)
  const times = [];
  for (let i = 0; i < 5; i++) {
    const cell = page.locator(`.ssg-body-row[data-row-key="P00000${i + 2}"] [data-ssg-col-key="stock"]`);
    await cell.click();
    await page.keyboard.type(String(8000 + i));
    const before = await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent);
    const t = await page.evaluate(() => performance.now());
    await page.keyboard.press('Enter');
    await page.waitForFunction((b) => document.querySelector('.ssg-bar-chip--diff')?.textContent !== b, before, { polling: 'raf' });
    times.push(Math.round((await page.evaluate(() => performance.now())) - t));
  }
  console.log('edit ms', times.join(','));
  // スクロール
  await page.mouse.move(700, 500);
  await page.evaluate(() => { window.__f = []; let l = performance.now(); const t = (x) => { window.__f.push(x - l); l = x; if (!window.__s) requestAnimationFrame(t); }; requestAnimationFrame(t); window.__lt = []; new PerformanceObserver((li) => { for (const e of li.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask' }); });
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 120); await sleep(16); }
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, -120); await sleep(16); }
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(250, 0); await sleep(16); }
  const r = await page.evaluate(() => { window.__s = true; const f = window.__f.slice(2).sort((a, b) => a - b); return { n: f.length, p50: Math.round(f[f.length >> 1]), p95: Math.round(f[Math.floor(f.length * 0.95)]), max: Math.round(f[f.length - 1]), lt: window.__lt }; });
  console.log('scroll', JSON.stringify(r));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
