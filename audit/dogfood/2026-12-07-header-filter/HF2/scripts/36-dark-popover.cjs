const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders', { colorScheme: 'dark', dpr: 2 });
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(400);
  await field(page, 'amount').locator('.ssg-header-filter-summary').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/36-dark-popover.png', clip: { x: 300, y: 160, width: 520, height: 330 } });
  await page.keyboard.press('Escape');
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('13/40');
  await page.waitForTimeout(500);
  await field(page, 'orderedAt').locator('input').hover();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'shots/36-dark-invalid-tip.png', clip: { x: 400, y: 160, width: 520, height: 160 } });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
