const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open({ query: '?motion=off' });
  await page.mouse.click(260, 307);
  console.log(JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  console.log(JSON.stringify(await page.evaluate(() => window.__grid.getSelection())));
  await browser.close();
})();
