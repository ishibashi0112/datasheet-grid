const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(200);
  const during = await page.evaluate(() => ({ info: window.grid.current.getPageInfo?.(), pager: document.querySelector('.ssg-pager')?.innerText.replace(/\n/g, ' '), calls: [...window.calls] }));
  await page.waitForSelector('[data-row-key]');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => ({ info: window.grid.current.getPageInfo?.(), calls: [...window.calls] }));
  console.log(url, '\n during', JSON.stringify(during), '\n after ', JSON.stringify(after));
  await browser.close();
})();
