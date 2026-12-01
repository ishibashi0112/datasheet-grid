const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
  await page.goto('http://127.0.0.1:5621/min/remount.html'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
  const b = await page.locator(`[data-row-key="a"] .ssg-body-cell[data-ssg-col-key="qty"]`).first().boundingBox();
  console.log(b);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.keyboard.type('10'); 
  await page.screenshot({ path: 'shots/24-min-debug.png' });
  console.log(await page.evaluate(() => [document.activeElement?.className, document.querySelector('.ssg-cell-editor')?.outerHTML?.slice(0,200)]));
  await browser.close();
})();
