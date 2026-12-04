const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5682/');
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(1000);
  console.log('badge:', await page.textContent('[data-testid=webmcp-status]'), 'modelContext:', await page.evaluate(() => typeof document.modelContext));
  // count tool object versions across many re-renders
  const before = await page.evaluate(() => window.__agentToolsVersions.length);
  for (let i = 0; i < 5; i++) await page.evaluate(() => window.__app.agentTools.execute('orders_get_view', {}));
  await page.waitForTimeout(300);
  console.log('tools objects re-created by 5 calls (log re-renders):', (await page.evaluate(() => window.__agentToolsVersions.length)) - before);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n') || '(no console output)');
  await browser.close();
})();
