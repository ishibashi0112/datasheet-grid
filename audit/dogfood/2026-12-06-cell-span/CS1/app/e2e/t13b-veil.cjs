const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.evaluate(() => window.__grid.scrollToRow(30, { align: 'start' })); await page.waitForTimeout(300);
  await page.click('text=再読み込み'); await page.waitForTimeout(150);
  await shot(page, 't13b-veil');
  await browser.close();
})();
