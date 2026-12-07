const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off', dpr: 2, viewport: { width: 1300, height: 700 } });
  await L.input(page, 'price').click();
  await page.keyboard.type('abc');
  await page.mouse.move(10, 10);
  await L.settle(page, 1200);
  console.log('no hover tip visible:', await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => /読めません/.test(e.textContent) && e.children.length === 0 && e.offsetParent).map(e => e.className)));
  await L.input(page, 'price').hover();
  await page.waitForTimeout(1200);
  console.log('hover tip visible:', await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => /読めません/.test(e.textContent) && e.children.length === 0 && e.offsetParent).map(e => e.className + ':' + e.textContent)));
  await page.screenshot({ path: '../shots/v09-invalid-hover.png', clip: { x: 300, y: 120, width: 700, height: 300 } });
  await browser.close();
})();
