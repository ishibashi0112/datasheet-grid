const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(400);
  const cb = await field(page, 'customer').boundingBox();
  const cell = { x: cb.x + 30, y: cb.y + cb.height + 18 };
  const key = await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane=center]')?.getAttribute('data-row-key'));
  await page.mouse.dblclick(cell.x, cell.y);
  await page.waitForTimeout(300);
  await page.keyboard.press('End');
  await page.keyboard.type(' Ltd');
  // click the Note field while editing
  await field(page, 'note').locator('input').click();
  await page.waitForTimeout(500);
  console.log('focus:', await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'editor open?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor input, .ssg-editor input, [data-ssg-editor] input')));
  console.log('row after:', JSON.stringify(await page.evaluate((k) => window.__hf2.rows().find((r) => String(r.id) === k)?.customer, key)));
  // type in the note field while the edit was committed; then ↓ to the grid and press Enter to edit
  await page.keyboard.type('vip');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(500);
  console.log('after ↓:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())), 'filters', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters)), 'rows', await page.evaluate(() => window.__hf2.grid.getRowCounts().shown));
  await page.keyboard.type('Call me');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('after editing note in row 1 (row leaves the vip filter):', await page.evaluate(() => window.__hf2.grid.getRowCounts().shown), 'active', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())));
  // undo with Ctrl+Z from the grid
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(800);
  console.log('after Ctrl+Z:', await page.evaluate(() => window.__hf2.grid.getRowCounts().shown), 'filters', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters)), 'note field', await field(page, 'note').locator('input').inputValue());
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
