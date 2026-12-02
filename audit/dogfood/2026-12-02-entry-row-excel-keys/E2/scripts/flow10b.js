const { open, reset, state } = require('./lib');
const sum = (s) => ({ rowsLen: s.rowsLen, newRow: s.newRow, active: s.active && `${s.active.row?.slice(0, 9)}/${s.active.col}`, added: s.changes.added.map((a) => `${a.row.description}|${a.row.amount}`) });
(async () => {
  await reset('never');
  const { browser, page } = await open({});
  const k = page.keyboard;
  const newRowText = () => page.evaluate(() => [...document.querySelectorAll('[data-ssg-new-row][data-pane=center] [data-ssg-col-key]')].map((c) => c.textContent).join('|'));
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Tab'); await k.press('Tab'); await k.type('Typed description'); await k.press('Tab');
  await page.evaluate(() => navigator.clipboard.writeText('4,400'));
  await k.press('Control+v');
  await page.waitForTimeout(300);
  console.log('after 1-cell paste', JSON.stringify(sum(await state(page))));
  await k.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after Ctrl+Z', JSON.stringify(sum(await state(page))), 'new row cells:', await newRowText());
  await k.press('Control+y');
  await page.waitForTimeout(300);
  console.log('after Ctrl+Y', JSON.stringify(sum(await state(page))));
  // compare: Enter-committed row then undo
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Tab'); await k.press('Tab'); await k.type('Second'); await k.press('Tab'); await k.type('99'); await k.press('Enter');
  await page.waitForTimeout(200);
  await k.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Enter-commit then Ctrl+Z', JSON.stringify(sum(await state(page))), 'new row cells:', await newRowText());
  await browser.close();
})();
