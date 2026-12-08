const { open, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000');
  const b = await cellBox(page, 'T000003', 'amount');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(400);
  await page.mouse.move(b.x + b.width / 2 + 3, b.y + b.height / 2);
  await page.waitForTimeout(1500);
  const tip = await page.evaluate(() => [...document.querySelectorAll('body > *')].map((e) => e.className + ':' + e.getAttribute('role') + ':' + e.textContent.slice(0, 80)).slice(-4));
  console.log(JSON.stringify(tip, null, 1));
  await page.screenshot({ path: 'shots/tip.png', clip: { x: 500, y: 200, width: 500, height: 200 } });
  await browser.close();
})();
