const { open, counts, filters, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(600);
  const f = field(page, 'amount');
  const snap = async (label) => {
    const d = await page.evaluate(() => ({
      counts: window.__hf2.grid.getRowCounts(),
      state: JSON.stringify(window.__hf2.grid.getState().filters.columnFilters),
      rowcount: document.querySelector('[role=grid]')?.getAttribute('aria-rowcount'),
      bar: document.querySelector('.ssg-bar-chip')?.textContent,
      chips: [...document.querySelectorAll('.ssg-filter-chip')].map((c) => c.textContent).join(' | '),
      lastLog: JSON.stringify(window.__hf2.filtersLog.at(-1)?.columnFilters),
      nlog: window.__hf2.filtersLog.length,
      firstAmounts: [...document.querySelectorAll('.ssg-body-cell[data-col-key="amount"], [data-column-key="amount"]')].slice(0, 5).map((c) => c.textContent),
    }));
    const face = await f.evaluate((el) => ({ sel: el.querySelector('select')?.value, input: el.querySelector('input')?.value, active: el.hasAttribute('data-ssg-filter-active') }));
    console.log(label.padEnd(28), JSON.stringify({ ...d, face }));
  };
  await f.locator('select').selectOption('blank');
  await page.waitForTimeout(1500);
  await snap('blank');
  await f.locator('select').selectOption('lt');
  await page.waitForTimeout(300);
  await snap('lt +300ms');
  await page.waitForTimeout(2000);
  await snap('lt +2300ms');
  await page.click('h1');
  await page.waitForTimeout(1000);
  await snap('after blur');
  await page.screenshot({ path: 'shots/21-blank-switch.png' });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
