const h = require('./h.cjs');
(async () => {
  const { browser, page } = await h.open();
  console.log(await page.evaluate(() => [...document.querySelectorAll('[role=columnheader]')].find(e => e.textContent.includes('品名')).outerHTML));
  await browser.close();
})();
