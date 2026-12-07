const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders', { dpr: 2 });
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(400);
  // set-only filters on dateSet via applyState (as a saved view would)
  await page.evaluate(() => window.__hf2.grid.applyState({ filters: { globalText: '', columnFilters: {
    orderedAt: { kind: 'dateSet', condition: null, set: { mode: 'include', values: ['2026-11-01', '2026-11-02'] } },
  } } }));
  await page.waitForTimeout(800);
  const info = await field(page, 'orderedAt').evaluate((el) => ({ active: el.hasAttribute('data-ssg-filter-active'), input: el.querySelector('input')?.value, placeholder: el.querySelector('input')?.placeholder, html: el.innerHTML.slice(0, 400) }));
  console.log(JSON.stringify(info), 'rows', await page.evaluate(() => window.__hf2.grid.getRowCounts().shown));
  await page.screenshot({ path: 'shots/40-set-only.png', clip: { x: 0, y: 130, width: 1100, height: 130 } });
  // type a condition, then clear the field: does the set stay (hidden)?
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.type('>=11/2');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('with condition:', await field(page, 'orderedAt').locator('input').inputValue(), await page.evaluate(() => window.__hf2.grid.getRowCounts().shown));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
