const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(400);
  const pop = page.locator('.ssg-filter-popover');
  // date preset "This month" from the popover
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(300);
  await pop.getByRole('button', { name: 'This month' }).first().click();
  await page.waitForTimeout(300);
  const close = pop.getByRole('button', { name: 'Close' });
  if (await close.count()) await close.click();
  await page.waitForTimeout(800);
  console.log('preset:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.orderedAt)), 'field:', await field(page, 'orderedAt').innerText(), '| count', await page.evaluate(() => window.__hf2.grid.getRowCounts().shown), 'exp', await page.evaluate(() => window.__hf2.rows().filter((r) => r.orderedAt.startsWith('2026-12')).length));
  // status: choose Paid + Shipped
  await field(page, 'status').locator('button').first().click();
  await pop.waitFor(); await page.waitForTimeout(400);
  console.log('status popover:', await pop.innerText().then((t) => t.replace(/\n+/g, ' | ')));
  await page.screenshot({ path: 'shots/32-status-popover.png' });
  await pop.locator('select').selectOption('paid');
  await page.waitForTimeout(200);
  const apply = pop.getByRole('button', { name: 'Apply' });
  if (await apply.count()) await apply.click();
  await page.waitForTimeout(800);
  console.log('status state:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.status)), 'field:', await field(page, 'status').innerText());
  // region choose 2
  await field(page, 'region').locator('button').first().click();
  await pop.waitFor(); await page.waitForTimeout(400);
  await pop.getByText('(Select all)').click();
  await pop.getByText('Japan', { exact: true }).click();
  await pop.getByText('Europe', { exact: true }).click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  console.log('region state:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.region)), 'field:', await field(page, 'region').innerText(), 'aria:', await field(page, 'region').locator('button').first().getAttribute('aria-label'));
  await page.screenshot({ path: 'shots/32-fields.png', clip: { x: 0, y: 130, width: 1100, height: 130 } });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
