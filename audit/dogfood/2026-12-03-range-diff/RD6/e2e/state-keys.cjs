const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto('http://localhost:5676/?view=orders&diff=1&deco=1');
  await page.waitForSelector('.ssg-body-row');
  await new Promise((r) => setTimeout(r, 600));
  console.log(JSON.stringify(await page.evaluate(() => window.__rd6.handles.orders.current.getState())).slice(0, 1500));
  await browser.close();
})();
