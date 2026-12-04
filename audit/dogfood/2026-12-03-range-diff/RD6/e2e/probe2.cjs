const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto('http://localhost:5676/?view=orders');
  await page.waitForSelector('.ssg-body-row');
  const h = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('[role="columnheader"]')];
    const q = cells.find((c) => c.textContent.includes('数量'));
    return q?.outerHTML.slice(0, 2000);
  });
  console.log(h);
  await browser.close();
})();
