const { open, field } = require('./lib.cjs');
const where = (page) => page.evaluate(() => { const a = document.activeElement; return (a?.getAttribute('aria-label') || a?.className || a?.tagName) + (document.querySelector('.ssg-filter-popover') ? ' [popover open: ' + document.querySelector('.ssg-filter-popover').querySelector('.ssg-filter-popover-title, [class*=title]')?.textContent + ']' : ''); });
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.waitForTimeout(500);
  // amount has a summary (2 conditions). Enter it with ArrowUp from the grid
  const ab = await field(page, 'amount').boundingBox();
  await page.mouse.click(ab.x + 20, ab.y + ab.height + 18);
  await page.keyboard.press('ArrowUp');
  console.log('ArrowUp onto summary:', await where(page));
  for (const k of ['Delete', 'Backspace']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(400);
    console.log(`${k} on summary:`, await where(page), JSON.stringify(await page.evaluate(() => Object.keys(window.__hf2.grid.getState().filters.columnFilters))));
  }
  await page.keyboard.type('5');
  await page.waitForTimeout(400);
  console.log('typed "5" on summary:', await where(page), JSON.stringify(await page.evaluate(() => Object.keys(window.__hf2.grid.getState().filters.columnFilters))));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  console.log('Enter on summary:', await where(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  console.log('Esc in popover:', await where(page));
  await page.keyboard.press('Space');
  await page.waitForTimeout(600);
  console.log('Space on summary:', await where(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  console.log('ArrowDown from summary:', await where(page), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())));
  // choice button region: ArrowUp from grid, Enter, choose Japan only, Close
  const rb = await field(page, 'region').boundingBox();
  await page.mouse.click(rb.x + 20, rb.y + rb.height + 18);
  await page.keyboard.press('ArrowUp');
  console.log('ArrowUp onto choice button:', await where(page));
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  console.log('Alt+ArrowDown on choice:', await where(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('Esc:', await where(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('Esc again (on button):', await where(page), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())));
  // touch: tap summary × on mobile
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
