const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:5684/');
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0005' }).first().click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  console.log('End, Tab ->', await page.evaluate(() => `${document.activeElement.className} [${document.activeElement.getAttribute('aria-label')}]`));
  await browser.close();
})();
