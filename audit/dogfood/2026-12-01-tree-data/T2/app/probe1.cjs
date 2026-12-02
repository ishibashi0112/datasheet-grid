const { chromium } = require('playwright');
const OUT = __dirname + '/../shots/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const url = process.argv[2] || 'http://localhost:5632/?arrive=0';
  const t = Date.now();
  await page.goto(url);
  await page.waitForSelector('.ssg-body-row', { timeout: 60000 });
  console.log('loaded ms', Date.now() - t);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: OUT + 'probe1.png' });
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 6);
    return rows.map((r) => r.outerHTML.slice(0, 1500));
  });
  console.log(info.join('\n\n'));
  console.log('genMs', await page.evaluate(() => window.__t2.genMs));
  console.log(logs.join('\n'));
  await browser.close();
})();
