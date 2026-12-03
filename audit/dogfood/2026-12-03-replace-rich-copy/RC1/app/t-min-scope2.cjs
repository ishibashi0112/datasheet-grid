const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 700, height: 500 } });
  await page.goto('http://localhost:5661/min-sort.html?mode=filter');
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400);
  await page.locator('.ssg-body-row[data-row-index="0"] .ssg-body-cell').first().click();
  await page.locator('.ssg-body-row[data-row-index="2"] .ssg-body-cell').first().click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar-check input').click();
  await page.locator('input[aria-label="検索文字列"]').click(); await page.keyboard.type('(株)A');
  await page.locator('input[aria-label="置換後の文字"]').click(); await page.keyboard.type('株式会社A');
  await page.waitForTimeout(300);
  await page.screenshot({ path: __dirname + '/../shots/min-scope-filter-1.png' });
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  console.log(await page.evaluate(() => ({ msg: document.querySelector('.ssg-find-bar-message').textContent, count: document.querySelector('.ssg-find-bar-count').textContent, checked: document.querySelector('.ssg-find-bar-check input').checked, overlay: document.querySelectorAll('.ssg-find-scope-overlay').length })));
  await page.screenshot({ path: __dirname + '/../shots/min-scope-filter-2.png' });
  await browser.close();
})();
