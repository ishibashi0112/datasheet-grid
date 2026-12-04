const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto('http://localhost:5671/');
  await page.waitForSelector('.ssg-range-decoration');
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => {
    const el = document.querySelector('[data-ssg-range-decoration="user-u-sato"]');
    const layer = el.parentElement;
    return { layerOuter: layer.outerHTML.slice(0, 3000), parentCls: layer.className, gp: layer.parentElement.className, styleOfEl: getComputedStyle(el).transition, styleLabel: getComputedStyle(el.querySelector('.ssg-range-decoration-label') || el).transition };
  });
  console.log(JSON.stringify(html, null, 1));
  await browser.close();
})();
