const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (!/DevTools|HMR|Fast Refresh/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  await page.goto('http://localhost:3681/repro-typo', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__agentTools && window.__grid);
  console.log(JSON.stringify(await page.evaluate(() => window.__agentTools.execute('grid_read_rows', { start: 0, count: 1, columns: ['cost'] }))));
  await page.waitForTimeout(500);
  console.log('console:', logs.join('\n'));
  await browser.close();
})();
