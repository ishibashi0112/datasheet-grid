const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('http://localhost:5684/min-state.html');
  await page.waitForSelector('.ssg-pager-button--page[aria-label="ページ 2"]');
  await page.locator('.ssg-pager-button--page[aria-label="ページ 5"]').click();
  await page.waitForTimeout(300);
  console.log('first visit:', JSON.stringify(await page.evaluate(() => window.__log)));
  await page.reload();
  await page.waitForTimeout(300);
  console.log('during loading after reload:', JSON.stringify(await page.evaluate(() => window.__log)), 'stored page:', await page.evaluate(() => JSON.parse(localStorage.getItem('orders-grid')).page));
  await page.waitForTimeout(1200);
  console.log('after load:', JSON.stringify(await page.evaluate(() => window.__log)), 'stored page:', await page.evaluate(() => JSON.parse(localStorage.getItem('orders-grid')).page), 'shown:', await page.locator('.ssg-pager-range').textContent());
  // 読み込み中にもう一度開き直す
  await page.reload();
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForTimeout(1500);
  console.log('reload twice quickly:', JSON.stringify(await page.evaluate(() => window.__log)), 'shown:', await page.locator('.ssg-pager-range').textContent());
  await browser.close();
})();
