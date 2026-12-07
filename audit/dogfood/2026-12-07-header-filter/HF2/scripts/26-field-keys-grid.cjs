// Inside a field: Ctrl+C / Ctrl+V / Ctrl+A / Ctrl+Z / Delete / Backspace / Home / End must not act on the grid
const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, context, page, logs } = await open('/orders', { clipboard: true });
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  const rowsSig = () => page.evaluate(() => JSON.stringify(window.__hf2.rows().slice(0, 3)) + window.__hf2.rows().length);
  const sel = () => page.evaluate(() => JSON.stringify(window.__hf2.grid.getState().selection ?? window.__hf2.grid.getSelection?.() ?? null));
  // select a range in the grid first (row1 customer .. row2 amount), copy it with Ctrl+C
  const cb = await field(page, 'customer').boundingBox();
  const ab = await field(page, 'amount').boundingBox();
  await page.mouse.click(cb.x + 20, cb.y + cb.height + 18);
  await page.keyboard.down('Shift'); await page.mouse.click(ab.x + 20, ab.y + cb.height + 18 + 36); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(300);
  const gridCopy = await page.evaluate(() => navigator.clipboard.readText());
  console.log('grid copy:', JSON.stringify(gridCopy));
  const before = await rowsSig();
  // Enter the field with ArrowUp from row 1? active cell is row 2 now; click field instead
  await field(page, 'note').locator('input').click();
  await page.keyboard.type('Leave at');
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(200);
  console.log('clipboard after Ctrl+A Ctrl+C in field:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.keyboard.press('End');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(500);
  console.log('field after paste:', JSON.stringify(await field(page, 'note').locator('input').inputValue()));
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(200);
  console.log('field after Ctrl+Z:', JSON.stringify(await field(page, 'note').locator('input').inputValue()));
  await page.keyboard.press('Delete');
  await page.keyboard.press('Home');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(800);
  console.log('field after Home+Delete:', JSON.stringify(await field(page, 'note').locator('input').inputValue()), 'state', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters)));
  console.log('grid rows unchanged:', before === (await rowsSig()));
  // paste multi-line TSV (copied from the grid) into the field
  await page.evaluate((t) => navigator.clipboard.writeText(t), gridCopy);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(800);
  console.log('field after pasting grid TSV:', JSON.stringify(await field(page, 'note').locator('input').inputValue()), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters.note ?? null)), 'rows unchanged:', before === (await rowsSig()));
  // Ctrl+Z after leaving the field: grid undo should not touch filters
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('after Esc focus:', await page.evaluate(() => document.activeElement?.className), 'note field', JSON.stringify(await field(page, 'note').locator('input').inputValue()), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().filters.columnFilters)));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
