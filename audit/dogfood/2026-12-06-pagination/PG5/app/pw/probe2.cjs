const { open } = require('./common.cjs');
(async () => {
  const { browser, page } = await open('http://localhost:5685/?delay=300&savefail=0');
  await page.waitForFunction(() => window.__pg5.rows().length > 0);
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].find((h) => h.textContent.includes('人数')).outerHTML.slice(0, 1500)));
  await browser.close();
})();
