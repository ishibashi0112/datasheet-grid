// Save view / Load view with second conditions and mode; load while a field has unapplied typing
const { open, field } = require('./lib.cjs');
const st = (page) => page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().filters));
const fields = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')].map((c) => c.getAttribute('data-ssg-header-filter-key') + '=' + (c.querySelector('input')?.value ?? c.querySelector('.ssg-header-filter-summary')?.textContent ?? '') + (c.querySelector('select') ? '[' + c.querySelector('select').value + ']' : '')).join(' | '));
const cnt = (page) => page.evaluate(() => window.__hf2.grid.getRowCounts().shown);
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(500);
  // Build a view: customer startsWith "sato" (button), amount 100..2000, note blank via popover? note: contains "gift" OR ... use popover for note
  await field(page, 'customer').locator('select').selectOption('startsWith');
  await page.keyboard.type('s');
  await page.keyboard.press('Enter');
  await field(page, 'amount').locator('input').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('>=1000');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Alt+ArrowDown');
  const pop = page.locator('.ssg-filter-popover');
  await pop.waitFor(); await page.waitForTimeout(300);
  await pop.getByText('+ Add condition').click();
  await pop.locator('select').nth(1).selectOption({ label: 'Less than' });
  await pop.locator('input[type=text], input:not([type])').nth(1).fill('2000');
  await pop.getByRole('button', { name: 'Apply' }).click();
  await page.waitForTimeout(1200);
  const saved = await st(page);
  const savedCount = await cnt(page);
  console.log('built view:', saved, savedCount);
  console.log('fields:', await fields(page));
  await page.click('[data-testid=save-view]');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(1000);
  console.log('cleared:', await st(page), await cnt(page));
  console.log('fields:', await fields(page));
  await page.click('[data-testid=load-view]');
  await page.waitForTimeout(1200);
  const loaded = await st(page);
  console.log('loaded == saved:', loaded === saved, await cnt(page), '(saved', savedCount + ')');
  if (loaded !== saved) console.log('  loaded:', loaded);
  console.log('fields:', await fields(page));
  // Now type into note (unapplied) and click Load view within 300ms
  await field(page, 'note').locator('input').click();
  await page.keyboard.type('rush');
  await page.click('[data-testid=load-view]');
  await page.waitForTimeout(1500);
  console.log('typed "rush" in note then Load view:', await st(page), await cnt(page));
  console.log('fields:', await fields(page));
  // Type into note, then applyState with the saved view by API (field focused, not blurred) 
  await field(page, 'note').locator('input').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('vip');
  await page.evaluate(() => window.__hf2.grid.applyState(JSON.parse(localStorage.getItem('hf2-orders-view'))));
  await page.waitForTimeout(1500);
  console.log('typed "vip" (focused) then applyState(saved):', await st(page), await cnt(page));
  console.log('fields:', await fields(page), 'focus:', await page.evaluate(() => document.activeElement?.getAttribute('aria-label')));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
