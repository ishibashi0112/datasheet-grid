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
  // click another column's field
  await field(page, 'customer').locator('input').click();
  await page.waitForTimeout(400);
  console.log('after clicking customer field: popover open?', await pop.count(), 'expanded attr on amount?', await field(page, 'amount').locator('[aria-expanded]').count());
  await page.keyboard.type('acme');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/41-popover-other-field.png' });
  console.log('state', await page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().filters.columnFilters)), 'popover', await pop.count());
  // click a body cell
  const b = await field(page, 'note').boundingBox();
  await page.mouse.click(b.x + 20, b.y + b.height + 60);
  await page.waitForTimeout(400);
  console.log('after clicking body cell: popover open?', await pop.count());
  // compare: open popover then click the page input
  await field(page, 'amount').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(400);
  await page.click('#ref-input');
  await page.waitForTimeout(400);
  console.log('after clicking page input: popover open?', await pop.count());
  // open the customer popover via Alt+Down then click the SAME field
  await field(page, 'customer').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(400);
  await field(page, 'customer').locator('input').click();
  await page.waitForTimeout(400);
  console.log('after clicking same column field: popover open?', await pop.count());
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
