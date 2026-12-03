// 在庫が外から絶えず更新される(applyRows undoable:false)間にすべて置換
const L = require('./lib.cjs');
const interval = Number(process.argv[2] ?? 1000);
const throttle = Number(process.argv[3] ?? 1);
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const cdp = await page.context().newCDPSession(page);
  await L.openReplace(page, '(株)', '株式会社');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate((ms) => {
    let n = 0;
    window.__live = setInterval(() => { n++; const id = 1 + ((n * 7919) % 100000); window.__rc3.handle().applyRows((rows) => rows.map((r) => (r.id === id ? { ...r, stock: (r.stock ?? 0) + 1 } : r)), { undoable: false }); }, ms);
  }, interval);
  await page.waitForTimeout(200);
  const t0 = Date.now();
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  await page.waitForFunction(() => { const m = document.querySelector('.ssg-find-bar-message')?.textContent ?? ''; return m && !/置換中/.test(m); }, null, { timeout: 120000 });
  const ms = Date.now() - t0;
  await page.evaluate(() => clearInterval(window.__live));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(500);
  const res = await page.evaluate(() => ({ msg: document.querySelector('.ssg-find-bar-message')?.textContent, left: window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length, stockChanged: window.__rc3.rows().filter((r, i) => r.stock !== window.__rc3.initial[i].stock).length }));
  console.log(`更新 ${interval}ms ごと・CPU ${throttle}x: ${ms}ms`, JSON.stringify(res));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
