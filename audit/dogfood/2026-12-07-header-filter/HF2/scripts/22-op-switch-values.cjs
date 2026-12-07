const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(600);
  const snap = async (k, label) => {
    await page.waitForTimeout(900);
    const f = field(page, k);
    const face = await f.evaluate((el) => ({ face: el.querySelector('.ssg-header-filter-operator-face')?.textContent, sel: el.querySelector('select')?.value, input: el.querySelector('input')?.value, invalid: el.querySelector('input')?.getAttribute('aria-invalid'), active: el.hasAttribute('data-ssg-filter-active') }));
    const st = await page.evaluate((k) => JSON.stringify(window.__hf2.grid.getState().filters.columnFilters[k] ?? null), k);
    const c = await page.evaluate(() => window.__hf2.grid.getRowCounts().shown);
    console.log(label.padEnd(44), c, JSON.stringify(face), st);
  };
  const go = async (k, op, text) => {
    const f = field(page, k);
    if (op) await f.locator('select').selectOption(op);
    if (text != null) { await f.locator('input').click(); await page.keyboard.press('Control+A'); await page.keyboard.type(text); await page.keyboard.press('Enter'); }
  };
  await go('amount', 'between', '100..500'); await snap('amount', 'between 100..500');
  await go('amount', 'gt'); await snap('amount', '-> gt (value 100..500 stays)');
  await page.keyboard.press('Enter'); await snap('amount', '   + Enter');
  await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await snap('amount', '   + Backspace (100..50)');
  await go('amount', 'gt', '2900'); await snap('amount', 'gt 2900');
  await go('amount', 'between'); await snap('amount', '-> between (value 2900)');
  await go('amount', 'ne'); await snap('amount', '-> ne (value 2900)');
  await go('amount', 'blank'); await snap('amount', '-> blank');
  await go('amount', 'gte'); await snap('amount', '-> gte (after blank)');
  // text
  await go('customer', null, 'acme'); await snap('customer', 'contains acme');
  await go('customer', 'equals'); await snap('customer', '-> equals');
  await go('customer', 'startsWith'); await snap('customer', '-> startsWith');
  // date
  await go('orderedAt', 'range', '12/1..12/31'); await snap('orderedAt', 'range 12/1..12/31');
  await go('orderedAt', 'onOrAfter'); await snap('orderedAt', '-> onOrAfter (value range)');
  await page.click('h1'); await snap('orderedAt', '   blur');
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
