const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(400);
  const pop = page.locator('.ssg-filter-popover');
  await field(page, 'amount').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(400);
  await page.keyboard.type('777');
  await field(page, 'customer').locator('input').click();
  await page.keyboard.type('ac');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  console.log('Esc in customer field: popover', await pop.count(), 'focus', await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.className), 'customer field', await field(page, 'customer').locator('input').inputValue());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  console.log('Esc again: popover', await pop.count(), 'focus', await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.className));
  // Alt+Down in customer while amount popover open
  await field(page, 'amount').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(400);
  await field(page, 'customer').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  console.log('Alt+Down on customer while amount popover open: popovers', await pop.count(), await pop.first().locator('.ssg-filter-popover-title, [class*=title]').first().textContent().catch(() => '?'));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
