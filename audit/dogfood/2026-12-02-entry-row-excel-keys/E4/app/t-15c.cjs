const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5644/min/lasttab.html');
  await page.waitForSelector('.ssg-body-row');
  await page.click('.ssg-body-row:not([data-ssg-new-row]) .ssg-body-cell >> nth=0');
  console.log('DATA ROW', await page.evaluate(() => document.querySelector('.ssg-body-row:not([data-ssg-new-row])').outerHTML.slice(0, 900)));
  await page.keyboard.press('ArrowDown');
  console.log('NEW ROW', await page.evaluate(() => [...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.outerHTML.slice(0, 1200)).join('\n----\n')));
  console.log('HDR', await page.evaluate(() => document.querySelector('.ssg-row-header-cell--new').outerHTML));
  await browser.close();
})();
