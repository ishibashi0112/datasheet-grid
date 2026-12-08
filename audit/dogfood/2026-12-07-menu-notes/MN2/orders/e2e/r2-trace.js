const { chromium } = require('playwright');
const L = require('./lib');
(async () => {
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  await page.goto(L.BASE + (process.argv[2] || '/repro')); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__t = [];
    const add = (n) => window.__t.push([n, performance.now()]);
    document.addEventListener('keydown', (e) => add('kd:' + e.key + '@' + (document.activeElement?.className || document.activeElement?.tagName || '').split(' ')[0]), true);
    new MutationObserver(() => {
      const d = !!document.querySelector('[role="dialog"]'), c = !!document.querySelector('.ssg-cell-editor');
      if (d !== window.__d) { window.__d = d; add('dialog=' + d); }
      if (c !== window.__c) { window.__c = c; add('celleditor=' + c); }
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('focusin', (e) => add('focus:' + (e.target.className || e.target.tagName).split(' ')[0]), true);
  });
  for (let i = 0; i < 4; i++) {
    const rk = `r${i + 1}`;
    await L.clickCell(page, rk, process.env.COL || 'memo');
    await page.waitForTimeout(100);
    await page.evaluate(() => { window.__t = []; });
    await page.keyboard.press('Shift+F2');
    await page.keyboard.type('hello');
    await page.waitForTimeout(300);
    const t = await page.evaluate(() => window.__t);
    const t0 = t[0]?.[1] ?? 0;
    console.log(`try ${i}:`, t.map(([n, v]) => `${n}+${(v - t0).toFixed(0)}`).join(' '));
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  }
  await b.close();
})();
