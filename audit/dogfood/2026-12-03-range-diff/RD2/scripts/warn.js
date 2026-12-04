// 機能の部品の組み合わせごとの開発時の警告と代わりの動き
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3672';
const OUT = __dirname + '/../shots';
(async () => {
  const browser = await chromium.launch();
  for (const v of (process.argv[2] || 'standard,ct,dv-only,rd-only,ct-dv,ct-dv-rd').split(',')) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto(`${BASE}/v/${v}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.ssg-root');
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({
      rootClass: document.querySelector('.ssg-root')?.className,
      bottomBar: [...document.querySelectorAll('[class*="ssg-bar"]')].map((e) => e.textContent).join(' | ').slice(0, 300),
      deco: document.querySelectorAll('.ssg-range-decoration').length,
      removedRows: document.querySelectorAll('.ssg-body-row--removed').length,
      unsavedCells: document.querySelectorAll('.ssg-body-cell--unsaved').length,
      addedRows: document.querySelectorAll('.ssg-body-row--added').length,
      navBtns: document.querySelectorAll('.ssg-bar-diff-nav-btn').length,
    }));
    await page.click('[data-testid=next]');
    await page.click('[data-testid=changes]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/warn-${v}.png` });
    console.log(`===== ${v}`);
    console.log(JSON.stringify(info));
    for (const l of logs) if (!/Download the React DevTools|HMR|Fast Refresh/.test(l)) console.log('  ' + l.replace(/\n/g, '\n    '));
    await ctx.close();
  }
  await browser.close();
})();
