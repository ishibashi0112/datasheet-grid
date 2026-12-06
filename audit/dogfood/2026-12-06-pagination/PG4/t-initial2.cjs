const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5684/?page=7');
  await page.waitForFunction(() => window.__pg4?.main.current);
  await page.waitForTimeout(300);
  console.log('during loading:', JSON.stringify(await page.evaluate(() => ({ info: window.__pg4.main.current.getPageInfo(), state: window.__pg4.main.current.getState().page, pager: document.querySelector('.app > .grid-wrap .ssg-pager').textContent }))));
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  console.log('after:', JSON.stringify(await page.evaluate(() => ({ info: window.__pg4.main.current.getPageInfo(), state: window.__pg4.main.current.getState().page, log: window.__pg4.pageLog.length }))));
  await browser.close();
})();
