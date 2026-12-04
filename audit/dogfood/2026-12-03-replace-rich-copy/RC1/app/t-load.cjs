const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5661/';
const SHOTS = __dirname + '/../shots/';
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: SHOTS + 'load.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
