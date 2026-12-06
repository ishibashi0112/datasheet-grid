const P = require('./pglib.cjs');
(async () => {
  const { browser, page } = await P.open(5686, 'orders', { query: 'delay=200&bar=default' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  console.log(await page.evaluate(() => document.querySelector('.ssg-pager').outerHTML));
  const snap = await page.locator('.ssg-pager').ariaSnapshot();
  console.log(snap);
  console.log(await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.className + ':' + e.textContent)));
  await browser.close();
})();
