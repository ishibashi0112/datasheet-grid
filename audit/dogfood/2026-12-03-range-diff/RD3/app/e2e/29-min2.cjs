const { chromium } = require('playwright');
const { sleep } = require('./lib.cjs');
(async () => {
  for (const q of ['', '?mode=true']) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto('http://localhost:5673/min2.html' + q);
    await page.waitForSelector('.ssg-body-row');
    await sleep(500);
    await page.locator('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="qty"]').click();
    await page.keyboard.type('20'); await page.keyboard.press('Enter');
    await sleep(300);
    await page.keyboard.type('30'); await page.keyboard.press('Enter');
    await sleep(300);
    console.log(q || '(baseline)', JSON.stringify(await page.evaluate(() => window.__log)), 'after:', await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff, .ssg-bar-chip--unsaved')?.textContent));
    await browser.close();
  }
})();
