const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  const ae = () => page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className} active=${document.querySelector('.ssg-bar--bottom')?.textContent?.match(/セル \S+/)?.[0]}`);
  await page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first().click();
  console.log('after click', await ae());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter', await ae());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('after Esc', await ae(), 'bar', await page.locator('.ssg-find-bar').count());
  await browser.close();
})();
