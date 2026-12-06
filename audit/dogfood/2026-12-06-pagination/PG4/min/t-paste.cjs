const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5684' });
  const page = await context.newPage();
  await page.goto('http://localhost:5684/min-paste.html');
  await page.waitForSelector('[role="gridcell"]');
  await page.locator('[role="gridcell"]', { hasText: /^9$/ }).first().click();
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() => navigator.clipboard.writeText('A\nB\nC\nD'));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await page.evaluate(() => window.__log), null, 1));
  // ページ送りなしで同じ(表の末尾)
  await browser.close();
})();
