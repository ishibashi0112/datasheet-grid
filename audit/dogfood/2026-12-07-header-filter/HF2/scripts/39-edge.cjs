const { open, field } = require('./lib.cjs');
const st = (page, k) => page.evaluate((k) => JSON.stringify(window.__hf2.grid.getState().filters.columnFilters[k] ?? null), k);
const cnt = (page) => page.evaluate(() => window.__hf2.grid.getRowCounts().shown);
const fv = (page, k) => field(page, k).evaluate((el) => (el.querySelector('input')?.value ?? '') + ' | ' + (el.querySelector('.ssg-header-filter-summary')?.textContent ?? ''));
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(400);
  const pop = page.locator('.ssg-filter-popover');
  // B: legacy number descriptor (parsed null = partial match on raw)
  await page.evaluate(() => window.__hf2.grid.applyState({ filters: { globalText: '', columnFilters: { amount: { kind: 'number', raw: '12', parsed: null } } } }));
  await page.waitForTimeout(800);
  console.log('B legacy number parsed:null:', await fv(page, 'amount'), await cnt(page), 'exp(contains "12")', await page.evaluate(() => window.__hf2.rows().filter((r) => String(r.amount ?? '').includes('12')).length));
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(400);
  // E: dateSet - uncheck the 2026 year in the checklist? choose only some values via search
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(400);
  const search = pop.getByPlaceholder('Search (Enter to apply)');
  await search.fill('2026-11');
  await search.press('Enter');
  await page.waitForTimeout(800);
  console.log('E set via search:', await st(page, 'orderedAt'), await cnt(page), 'field:', await fv(page, 'orderedAt'));
  if (await pop.count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('>=11/15');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('E + field >=11/15:', await st(page, 'orderedAt'), await cnt(page), 'exp', await page.evaluate(() => window.__hf2.rows().filter((r) => r.orderedAt.startsWith('2026-11') && r.orderedAt >= '2026-11-15').length), 'field:', await fv(page, 'orderedAt'));
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('E field cleared:', await st(page, 'orderedAt'), await cnt(page));
  // F: popover open with unapplied edit, then click into another field and type
  await field(page, 'amount').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop.waitFor(); await page.waitForTimeout(400);
  await page.keyboard.type('777');
  await field(page, 'customer').locator('input').click();
  await page.waitForTimeout(300);
  console.log('F popover open after clicking another field?', await pop.count(), 'focus', await page.evaluate(() => document.activeElement.getAttribute('aria-label')));
  await page.keyboard.type('acme');
  await page.waitForTimeout(800);
  console.log('F state:', await page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().filters.columnFilters)), await cnt(page));
  // G: chip × while the field has unapplied typing
  await field(page, 'customer').locator('input').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('glob');
  await page.locator('.ssg-filter-chip').filter({ hasText: 'Customer' }).locator('button').last().click();
  await page.waitForTimeout(800);
  console.log('G after chip × with unapplied typing:', await st(page, 'customer'), 'field:', await fv(page, 'customer'), 'chips', await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip')].map((c) => c.textContent).join(' / ')));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
