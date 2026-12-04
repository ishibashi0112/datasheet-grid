// JS ヒープ(GC の後)。同じデータ(取り込む前と後の 2 つの配列)で、追跡なし / true / baseline / baseline + 飾り
const { chromium } = require('playwright');
const { sleep, BASE } = require('./lib.cjs');
(async () => {
  const cfgs = [['off', '?initial=imported&track=off&deco=none'], ['true', '?initial=imported&track=true&deco=none'], ['baseline', '?initial=imported&deco=none'], ['baseline+all', '?initial=imported&deco=all'], ['baseline+dense', '?initial=imported&deco=dense']];
  const browser = await chromium.launch();
  for (const [name, q] of cfgs) {
    const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(BASE + q);
    await page.waitForSelector('.ssg-root');
    await sleep(4000);
    const m = [];
    for (let i = 0; i < 2; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(300); const u = await cdp.send('Runtime.getHeapUsage'); m.push(Math.round(u.usedSize / 1048576 * 10) / 10); }
    // ▼ を 20 回と changedOnly 切り替えの後
    if (name.startsWith('baseline')) {
      for (let i = 0; i < 20; i++) await page.evaluate(() => window.__app.grid().goToNextChange());
      await page.click('[data-testid=opt-changed-only]'); await sleep(800); await page.click('[data-testid=opt-changed-only]'); await sleep(800);
      await cdp.send('HeapProfiler.collectGarbage'); await sleep(300);
      const u = await cdp.send('Runtime.getHeapUsage'); m.push('after ops ' + Math.round(u.usedSize / 1048576 * 10) / 10);
    }
    console.log(name, 'MB', m.join(' / '));
    await context.close();
  }
  await browser.close();
})();
