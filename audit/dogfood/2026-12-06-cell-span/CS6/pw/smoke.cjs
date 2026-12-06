const { chromium } = require('playwright');
(async () => {
  const port = process.argv[2] || '5766';
  const scene = process.argv[3] || 'main';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(`http://127.0.0.1:${port}/?scene=${scene}`);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `smoke-${port}-${scene}.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
