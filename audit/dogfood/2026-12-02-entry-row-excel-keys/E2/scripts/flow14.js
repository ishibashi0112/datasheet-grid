// Duplicate an expense: Shift+Space, Ctrl+C on a row, paste into the new row.
const { open, reset, state, cellR } = require('./lib');
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({});
  const k = page.keyboard;
  await (await cellR(page, 'exp-00010', 'description')).click();
  await k.press('Shift+Space');
  await k.press('Control+c');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('clipboard', JSON.stringify(clip));
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Control+v');
  await page.waitForTimeout(300);
  const s = await state(page);
  console.log('added', JSON.stringify(s.changes.added.map((a) => a.row)));
  console.log('src', JSON.stringify(await page.evaluate(() => window.__rows.find((r) => r.id === 'exp-00010'))));
  // Cut the whole row and paste into the new row (move to end)
  await (await cellR(page, 'exp-00011', 'description')).click();
  console.log('active after click 11', JSON.stringify((await state(page)).active));
  await k.press('Shift+Space');
  await k.press('Control+x');
  console.log('clip right after Ctrl+X', JSON.stringify((await page.evaluate(() => navigator.clipboard.readText())).slice(0, 30)), 'active', JSON.stringify((await state(page)).active), 'bar', (await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent)).slice(-40));
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Control+v');
  await page.waitForTimeout(300);
  const s2 = await state(page);
  console.log('after cut-row paste: added', s2.changes.addedCount, 'last added', JSON.stringify(s2.changes.added.at(-1).row));
  console.log('source row now', JSON.stringify(await page.evaluate(() => window.__rows.find((r) => r.id === 'exp-00011'))));
  console.log('unsaved cells', JSON.stringify(s2.changes.rows.map((c) => `${c.rowKey}:${c.columnKeys}`)));
  console.log(logs.filter((l) => l.type === 'error' || l.type === 'warning').map((l) => l.text.slice(0, 300)));
  await browser.close();
})();
