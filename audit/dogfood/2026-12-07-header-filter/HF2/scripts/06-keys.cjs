const { open, counts, filters, field } = require('./lib.cjs');
const where = (page) => page.evaluate(() => {
  const a = document.activeElement;
  const cell = a?.closest?.('[data-ssg-header-filter-key]');
  const st = window.__hf2.grid.getState ? null : null;
  return {
    tag: a?.tagName, cls: (a?.className || '').toString().slice(0, 60), key: cell?.getAttribute('data-ssg-header-filter-key') || null,
    aria: a?.getAttribute?.('aria-label'), id: a?.id || null,
  };
});
const active = (page) => page.evaluate(() => {
  const c = document.querySelector('.ssg-active-cell, [data-ssg-active-cell]');
  return window.__hf2.grid.getActiveCell ? JSON.stringify(window.__hf2.grid.getActiveCell()) : null;
});
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(200);
  const log = async (label) => console.log(label.padEnd(34), JSON.stringify(await where(page)), await active(page));
  // click on the 1st body cell of Customer
  const firstCustomer = page.locator('.ssg-body-cell').filter({ hasText: 'Acme Corp' }).first();
  // simpler: click row 1, column Customer via coordinates of header filter cell
  const box = await field(page, 'customer').boundingBox();
  await page.mouse.click(box.x + 30, box.y + box.height + 18);
  await page.waitForTimeout(100);
  await log('clicked body row1 customer');
  await page.keyboard.press('ArrowUp'); await log('ArrowUp');
  await page.keyboard.type('acme');
  await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await log('typed acme + Enter'); console.log('  counts', JSON.stringify(await counts(page)));
  await page.keyboard.press('Tab'); await log('Tab');
  await page.keyboard.press('Tab'); await log('Tab');
  await page.keyboard.press('Tab'); await log('Tab');
  await page.keyboard.press('Shift+Tab'); await log('Shift+Tab');
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(600); await log('Alt+ArrowDown');
  console.log('  popover:', await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.textContent?.slice(0, 200)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); await log('Escape (popover)');
  await page.keyboard.press('ArrowDown'); await log('ArrowDown');
  await page.keyboard.press('ArrowUp'); await log('ArrowUp again');
  await page.keyboard.type('x');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); await log('typed x + Escape');
  console.log('  customer field value', await field(page, 'customer').locator('input').inputValue(), JSON.stringify((await filters(page)).columnFilters));
  // Tab through all fields to the end
  await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); await log('Tab#' + i); }
  // go back up to the first field and Shift+Tab out
  const ob = await field(page, 'orderNo').locator('input');
  await ob.click(); await log('click orderNo field');
  await page.keyboard.press('Shift+Tab'); await log('Shift+Tab from first field');
  await page.keyboard.press('Shift+Tab'); await log('Shift+Tab again');
  // tabbing in from page input
  await page.click('#ref-input'); await log('click page input');
  await page.keyboard.press('Tab'); await log('Tab from page input');
  await page.keyboard.press('Tab'); await log('Tab again');
  await page.keyboard.press('Tab'); await log('Tab again');
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
