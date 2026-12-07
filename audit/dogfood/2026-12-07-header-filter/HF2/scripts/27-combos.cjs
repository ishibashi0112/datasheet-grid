const { open, field } = require('./lib.cjs');
const st = (page) => page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().filters));
const cnt = (page) => page.evaluate(() => window.__hf2.grid.getRowCounts().shown);
const exp = (page, src) => page.evaluate((src) => { const fn = new Function('r', 'return (' + src + ')(r)'); return window.__hf2.rows().filter(fn).length; }, src);
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  // (c) amount > 1000, then edit first row's amount to 5 -> row should leave the view
  await field(page, 'amount').locator('input').click();
  await page.keyboard.type('>1000');
  await page.keyboard.press('ArrowDown'); // to grid row 1 (amount column) — applies?
  await page.waitForTimeout(900);
  console.log('typed >1000 then ArrowDown:', await st(page), await cnt(page), 'exp', await exp(page, '(r)=>r.amount!=null&&r.amount>1000'), 'active', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())), 'focus', await page.evaluate(() => document.activeElement.className));
  const firstKey = await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane=center]')?.getAttribute('data-row-key'));
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const row = await page.evaluate((k) => window.__hf2.rows().find((r) => String(r.id) === k), firstKey);
  console.log('edited row', firstKey, 'amount now', row?.amount, 'count', await cnt(page), 'exp', await exp(page, '(r)=>r.amount!=null&&r.amount>1000'), 'row still in DOM?', await page.evaluate((k) => !!document.querySelector(`.ssg-body-row[data-row-key="${k}"]`), firstKey));
  console.log('filters unchanged?', await st(page));
  // (d) type in customer and immediately sort by amount via applyState (before 300ms)
  await field(page, 'customer').locator('input').click();
  await page.keyboard.type('wing');
  await page.evaluate(() => window.__hf2.grid.applyState({ sort: [{ columnKey: 'amount', direction: 'asc' }] }));
  await page.waitForTimeout(1000);
  console.log('typed wing + sort applyState:', await st(page), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().sort)), await cnt(page), 'exp', await exp(page, `(r)=>r.amount!=null&&r.amount>1000&&r.customer.toLowerCase().includes('wing')`));
  // (e) type into note then scroll the grid with the wheel before 300ms
  await field(page, 'note').locator('input').click();
  await page.keyboard.type('gift');
  const nb = await field(page, 'note').boundingBox();
  await page.mouse.move(nb.x + 10, nb.y + 200);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1000);
  console.log('typed gift + wheel:', await st(page), await cnt(page), 'focus', await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'scroll', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getScrollPosition?.())));
  // (g) global filter + field
  await page.getByPlaceholder('Filter all columns').fill('japan');
  await page.waitForTimeout(1200);
  console.log('global japan:', await st(page), await cnt(page), 'exp', await exp(page, `(r)=>r.amount!=null&&r.amount>1000&&r.customer.toLowerCase().includes('wing')&&r.note.toLowerCase().includes('gift')&&Object.values(r).some(v=>String(v).toLowerCase().includes('japan'))`));
  await page.getByPlaceholder('Filter all columns').fill('');
  // (h) filterConditions 2 -> 1 with an active second condition
  await page.evaluate(() => window.__hf2.grid.applyState({ filters: { globalText: '', columnFilters: { amount: { kind: 'number', raw: '<100', parsed: { mode: 'comparison', operator: '<', value: 100 }, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 40000 } } } } } }));
  await page.waitForTimeout(800);
  const c2 = await cnt(page);
  await page.getByLabel('Two conditions').uncheck();
  await page.waitForTimeout(800);
  console.log('2 conds -> filterConditions 1:', c2, '->', await cnt(page), await st(page), 'field:', await field(page, 'amount').innerText());
  await field(page, 'amount').locator('.ssg-header-filter-summary').click();
  await page.waitForTimeout(800);
  console.log('popover (filterConditions=1, existing 2nd):', await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.replace(/\n+/g, ' | ')));
  await page.screenshot({ path: 'shots/27-fc1-popover.png' });
  await page.keyboard.press('Escape');
  await page.getByLabel('Two conditions').check();
  // (i) headerFilters off and on while conditions exist
  await page.getByLabel('Filter row').uncheck();
  await page.waitForTimeout(400);
  console.log('filter row off: rows', await page.evaluate(() => document.querySelectorAll('.ssg-header-filter-row').length), await st(page), await cnt(page));
  await page.getByLabel('Filter row').check();
  await page.waitForTimeout(400);
  console.log('filter row on: field', await field(page, 'amount').innerText());
  // (j) Reload (loading) while typing
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  await field(page, 'customer').locator('input').click();
  await page.keyboard.type('glo');
  await page.evaluate(() => document.querySelector('[data-testid=reload]').click());
  await page.keyboard.type('bex');
  await page.waitForTimeout(100);
  console.log('during loading: focus', await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'field', await field(page, 'customer').locator('input').inputValue(), 'disabled?', await field(page, 'customer').locator('input').isDisabled(), 'root loading?', await page.evaluate(() => document.querySelector('.ssg-root').className));
  await page.waitForTimeout(2000);
  console.log('after reload:', await st(page), await cnt(page), 'field', await field(page, 'customer').locator('input').inputValue(), 'exp', await exp(page, `(r)=>r.customer.toLowerCase().includes('globex')`));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
