const L = require('./lib');
(async () => {
  const dark = process.env.DARK === '1';
  const { browser, page, logs } = await L.launch({ mac: process.env.MAC === '1', dpr: 2 });
  await L.gotoGrid(page, '/orders?fail=0');
  if (dark) { await page.click('[data-testid="dark"]'); await page.waitForTimeout(300); }
  await L.clickCell(page, 'o-5', 'customer');
  await page.keyboard.press('Shift+F2');
  await page.waitForSelector('[role="dialog"]');
  await page.keyboard.insertText('Long note. '.repeat(30));
  await page.waitForTimeout(50);
  const op1 = await page.evaluate(() => getComputedStyle(document.querySelector('[role="dialog"]')).opacity);
  await page.waitForTimeout(1000);
  const op2 = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('[role="dialog"]')); return [s.opacity, s.backgroundColor, s.animationName, s.transitionDuration]; });
  console.log('opacity right after', op1, 'after 1s', JSON.stringify(op2));
  await page.screenshot({ path: `${L.SHOTS}/s4b-note${dark ? '-dark' : ''}.png`, clip: { x: 200, y: 250, width: 600, height: 300 } });
  await page.keyboard.press('Escape');
  // menu look in dark
  await L.clickCell(page, 'o-1', 'customer', { button: 'right' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${L.SHOTS}/s4b-menu${dark ? '-dark' : ''}.png`, clip: { x: 200, y: 140, width: 500, height: 660 } });
  await browser.close();
})();
