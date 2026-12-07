const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders', { colorScheme: 'dark' });
  await page.waitForTimeout(800);
  console.log('html class:', await page.evaluate(() => document.documentElement.className));
  // make an invalid field + focus another
  await field(page, 'customer').locator('input').click();
  await page.keyboard.type('acme');
  await page.keyboard.press('Enter');
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('>12/1');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/16-dark.png' });
  await page.screenshot({ path: 'shots/16-dark-zoom.png', clip: { x: 0, y: 130, width: 1100, height: 130 }, scale: 'device' });
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/16-dark-ops.png', clip: { x: 0, y: 130, width: 1100, height: 130 } });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console output)');
  await browser.close();
})();
