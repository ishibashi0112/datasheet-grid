const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:3681/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '../shots/01-initial.png' });
  const defs = await page.evaluate(() => window.__log);
  fs.writeFileSync('../defs-log.json', JSON.stringify(defs, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
