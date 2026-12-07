const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.evaluate(() => window.__hf2.grid.openFilterManager());
  await page.waitForTimeout(1000);
  console.log(await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d ? d.className + ' :: ' + d.outerHTML.slice(0, 1500) : 'none'; }));
  await browser.close();
})();
