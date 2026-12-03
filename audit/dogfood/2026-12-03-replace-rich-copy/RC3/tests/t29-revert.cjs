const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  await L.openReplace(page, '田中工業', '田中工業本社');
  console.log(await L.clickReplaceAll(page), await page.evaluate(() => window.__rc3.handle().getChanges().cellCount), await page.locator('.ssg-bar--bottom').textContent());
  await L.openReplace(page, '田中工業本社', '田中工業');
  console.log(await L.clickReplaceAll(page), await page.evaluate(() => window.__rc3.handle().getChanges().cellCount), await page.locator('.ssg-bar--bottom').textContent(), '| save:', await page.locator('[data-testid=save]').textContent());
  console.log('marks in DOM', await page.locator('.ssg-body-cell--unsaved').count());
  await browser.close();
})();
