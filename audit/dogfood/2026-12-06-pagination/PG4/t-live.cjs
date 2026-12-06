// ページを替えたときの aria-live の移り変わり(時刻つき)
const { chromium } = require('playwright');
const BASE = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__liveLog = [];
    const t0 = performance.now();
    new MutationObserver(() => {
      document.querySelectorAll('.app > .grid-wrap .ssg-pager [aria-live]').forEach((el) => {
        const t = el.textContent;
        const last = window.__liveLog[window.__liveLog.length - 1];
        if (!last || last.text !== t) window.__liveLog.push({ t: Math.round(performance.now() - t0), text: t });
      });
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.goto(BASE + (process.argv[2] || ''));
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  console.log('load:', JSON.stringify(await page.evaluate(() => window.__liveLog)));
  await page.evaluate(() => (window.__liveLog.length = 0));
  await page.locator('.app > .grid-wrap .ssg-pager-button--next').click();
  await page.waitForTimeout(2500);
  console.log('click next:', JSON.stringify(await page.evaluate(() => window.__liveLog)));
  await page.evaluate(() => (window.__liveLog.length = 0));
  await page.locator('.app > .grid-wrap .ssg-pager-button--next').click();
  await page.waitForTimeout(100);
  await page.locator('.app > .grid-wrap .ssg-pager-button--next').click();
  await page.waitForTimeout(2500);
  console.log('click next x2 quickly:', JSON.stringify(await page.evaluate(() => window.__liveLog)));
  await page.evaluate(() => (window.__liveLog.length = 0));
  await page.evaluate(() => window.__pg4.main.current.setPage(10));
  await page.waitForTimeout(2500);
  console.log('setPage(10):', JSON.stringify(await page.evaluate(() => window.__liveLog)));
  await browser.close();
})();
