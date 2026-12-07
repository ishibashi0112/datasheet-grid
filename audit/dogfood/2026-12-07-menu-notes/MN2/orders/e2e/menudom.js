const { launch, gotoGrid, cellBox, SHOTS } = require('./lib');
(async () => {
  const { browser, page, logs } = await launch({ mac: process.env.MAC === '1' });
  await gotoGrid(page, process.argv[2] || '/orders');
  const b = await cellBox(page, 'o-1', 'customer');
  await page.mouse.click(b.x + 20, b.y + 10, { button: 'right' });
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => document.querySelector('[role="menu"]').outerHTML));
  console.log(await page.evaluate(() => [navigator.platform, navigator.userAgent]));
  await page.screenshot({ path: `${SHOTS}/menu-dom.png` });
  await browser.close();
})();
