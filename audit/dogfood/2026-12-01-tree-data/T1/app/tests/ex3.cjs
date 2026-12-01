const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open();
  console.log(await page.evaluate(() => [...new Set([...document.querySelectorAll('[class*="bar"]')].map((e) => e.className.toString().split(' ')[0]))]));
  await browser.close();
})();
