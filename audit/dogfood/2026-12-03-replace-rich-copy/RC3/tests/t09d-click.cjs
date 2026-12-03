const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  const ae = () => page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className} q=${document.querySelector('.ssg-find-bar input')?.value} r=${document.querySelectorAll('.ssg-find-bar input')[1]?.value}`);
  console.log('before', await ae());
  await page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first().click();
  console.log('after click', await ae());
  await page.keyboard.type('abc');
  console.log('after type abc', await ae(), await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after enter', await ae(), await page.evaluate(() => window.__rc3.rows()[6].name));
  await page.keyboard.press('F2'); await page.waitForTimeout(100);
  await page.keyboard.type('ほげ'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('F2 + type JP', await ae(), await page.evaluate(() => window.__rc3.rows()[7].name));
  await browser.close();
})();
