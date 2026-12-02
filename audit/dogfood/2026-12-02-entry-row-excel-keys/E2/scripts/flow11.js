// Combinations with standardFeatures: export, autosize, select-all, column hide with draft.
const { open, reset, SHOTS, printLogs, state, addExpense } = require('./lib');
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({});
  const k = page.keyboard;
  await addExpense(page, { date: '2026-11-30', cat: 't', desc: 'Added row', amount: 900 });
  // draft in new row
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Tab'); await k.press('Tab'); await k.type('Draft only'); await k.press('Tab');
  const exp = await page.evaluate(() => { const d = window.__grid.getExportData(); return { rows: d.rows?.length ?? d.length, last: JSON.stringify((d.rows ?? d).at(-1)).slice(0, 200) }; });
  console.log('export (draft open)', exp);
  // autosize Date column by double-clicking the resize handle
  const before = await page.evaluate(() => document.querySelector('[role=columnheader][data-ssg-col-key=date], .ssg-header-cell[data-ssg-col-key=date]')?.getBoundingClientRect().width);
  const handle = page.locator('.ssg-header-cell[data-ssg-col-key=date] .ssg-header-resize').first();
  const hb = await handle.boundingBox().catch(() => null);
  console.log('date header width', before, 'handle', hb && [hb.x, hb.y]);
  if (hb) { await page.mouse.dblclick(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.waitForTimeout(400); }
  const after = await page.evaluate(() => document.querySelector('.ssg-header-cell[data-ssg-col-key=date]')?.getBoundingClientRect().width);
  console.log('date width after autosize', after);
  const s = await state(page);
  console.log('after autosize: newRow', s.newRow, 'added', s.changes.addedCount, 'rowsLen', s.rowsLen);
  await page.screenshot({ path: `${SHOTS}/f11-autosize.png` });
  // select-all checkbox
  await page.locator('.ssg-corner-cell .ssg-row-checkbox').first().click();
  await page.waitForTimeout(200);
  console.log('select all count', await page.evaluate(() => window.__grid.getSelectedRowCount()), 'delete button', await page.textContent('[data-testid=delete]'));
  await page.locator('.ssg-corner-cell .ssg-row-checkbox').first().click();
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
