const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://127.0.0.1:5625/';
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '../shots/smoke.png' });
  console.log(logs.join('\n'));
  console.log('rows rendered', await page.locator('.ssg-body-row').count());
  await browser.close();
})();
