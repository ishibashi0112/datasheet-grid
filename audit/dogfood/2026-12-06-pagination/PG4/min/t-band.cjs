const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  for (const w of [900, 600, 481, 480]) {
    await page.goto(`http://localhost:5684/min-pager.html?nobar=1&w=${w}`);
    await page.waitForSelector('.ssg-pager');
    console.log(`band width ${w}: class=${await page.evaluate(() => document.querySelector('.ssg-pager').className)} 表示件数 visible =`, await page.locator('.ssg-pager-size-select').isVisible());
  }
  await page.goto(`http://localhost:5684/min-pager.html?nobar=1&w=900`);
  await page.waitForSelector('.ssg-pager');
  await page.screenshot({ path: 'shots/44-min-band-900.png', clip: { x: 0, y: 340, width: 920, height: 80 } });
  await browser.close();
})();
