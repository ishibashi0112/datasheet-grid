const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(600);
  const f = field(page, 'amount');
  const snap = async (label) => {
    await page.waitForTimeout(900);
    const face = await f.evaluate((el) => ({ face: el.querySelector('.ssg-header-filter-operator-face')?.textContent, input: el.querySelector('input')?.value, invalid: el.querySelector('input')?.getAttribute('aria-invalid') }));
    const st = await page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().filters.columnFilters.amount?.parsed ?? null));
    const c = await page.evaluate(() => window.__hf2.grid.getRowCounts().shown);
    const exp = await page.evaluate(() => ({ gt100: window.__hf2.rows().filter((r) => r.amount != null && r.amount > 100).length, lt100: window.__hf2.rows().filter((r) => r.amount != null && r.amount < 100).length }));
    console.log(label.padEnd(36), c, JSON.stringify(exp), JSON.stringify(face), st);
  };
  await f.locator('select').selectOption('lt');
  await f.locator('input').click();
  await page.keyboard.type('>100');
  await snap('button < , typed ">100" (300ms)');
  await page.keyboard.press('Enter');
  await snap('  + Enter');
  await page.keyboard.press('Tab');
  await snap('  + Tab away');
  await page.screenshot({ path: 'shots/23-op-typed.png', clip: { x: 500, y: 180, width: 300, height: 80 } });
  // date: button = (equals), type >=12/1
  const d = field(page, 'orderedAt');
  await d.locator('input').click();
  await page.keyboard.type('>=12/1');
  await page.waitForTimeout(900);
  console.log('date button "=" typed >=12/1:', JSON.stringify(await d.evaluate((el) => ({ face: el.querySelector('.ssg-header-filter-operator-face')?.textContent, input: el.querySelector('input')?.value, invalid: el.querySelector('input')?.getAttribute('aria-invalid') }))), await page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().filters.columnFilters.orderedAt ?? null)));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
