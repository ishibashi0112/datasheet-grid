const { chromium } = require('playwright');
const URL = 'http://localhost:5661/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await page.goto(URL);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    const cells = [...document.querySelectorAll('[data-row-key="SO-26-00002"]')].map(e => e.outerHTML.slice(0, 600));
    return cells.join('\n---\n');
  });
  console.log(html);
  await browser.close();
})();
