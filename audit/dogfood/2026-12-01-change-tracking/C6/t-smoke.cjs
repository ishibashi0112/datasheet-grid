const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:5626/';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  console.log('load ms', Date.now() - t0);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'shots/smoke.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
