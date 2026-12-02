const { open, printLogs } = require('./lib');
const snap = (page) => page.evaluate(() => ({ rows: window.__rows.map((r) => `${r.id}:${r.name}:${r.qty}`).join(' | '), newRow: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), header: document.querySelector('[data-ssg-new-row] [role=rowheader]')?.getAttribute('aria-label'), ch: (() => { const c = window.__grid.getChanges(); return { added: c.addedCount, cells: c.cellCount }; })() }));
(async () => {
  const { browser, page, logs } = await open({ path: '/min?v=track' });
  const k = page.keyboard;
  // 1) type then Backspace to empty in editor, Tab away
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.type('K'); await k.press('Backspace'); await k.press('Tab');
  console.log('typed K, backspace, Tab:', await snap(page));
  await page.locator('[role=row][data-row-key="a"] [data-ssg-col-key="name"]').first().click();
  await page.waitForTimeout(150);
  console.log(' -> click another row:', await snap(page));
  // 2) type value, Tab (draft), then Delete that cell (draft empty), click another row
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.type('Kiwi'); await k.press('Tab'); await k.press('ArrowLeft');
  console.log('draft Kiwi:', await snap(page));
  await k.press('Delete');
  await page.waitForTimeout(100);
  console.log('after Delete:', await snap(page));
  await page.locator('[role=row][data-row-key="b"] [data-ssg-col-key="name"]').first().click();
  await page.waitForTimeout(150);
  console.log(' -> click another row:', await snap(page));
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
