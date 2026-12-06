const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5684/min-pager.html?label=' + encodeURIComponent('社員名簿のページ'));
  await page.waitForSelector('.ssg-pager');
  console.log(await page.evaluate(() => document.querySelector('nav').getAttribute('aria-label')));
  await browser.close();
})();
