const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:3633/wbs', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-row', { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'shots/step1-no-feature.png' });
  const info = await page.evaluate(() => ({
    rows: document.querySelectorAll('.ssg-body-row').length,
    role: document.querySelector('[role="grid"],[role="treegrid"]')?.getAttribute('role'),
    tree: document.querySelectorAll('.ssg-tree-cell').length,
  }));
  console.log(JSON.stringify(info));
  console.log(logs.join('\n'));
  await browser.close();
})();
