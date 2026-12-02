// Excel keys in /lite (standardFeatures + excelShortcutsFeature, no motionExtras).
const { open, reset, SHOTS, printLogs, state, cell, cellR } = require('./lib');
const sum = (s) => ({ rowsLen: s.rowsLen, newRow: s.newRow, bar: s.bar, active: s.active && `${s.active.row?.slice(0, 9)}/${s.active.col}`, rows: s.changes.rows.map((c) => `${c.rowKey.slice(0, 9)}:${c.columnKeys.join('+')}`), added: s.changes.added.map((a) => `${a.rowKey.slice(0, 8)} ${a.row.description}|${a.row.memo}`), removed: s.changes.removed.map((r) => r.rowKey) });
const rowsOf = (page, ids, key) => page.evaluate(([ids, key]) => ids.map((id) => window.__rows.find((r) => r.id === id)?.[key]), [ids, key]);
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({});
  const k = page.keyboard;
  // --- cut description of rows 2-3 and paste into the new row
  await (await cellR(page, 'exp-00002', 'description')).click();
  await k.press('Shift+ArrowDown');
  await k.press('Control+x');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('clipboard after Ctrl+X:', JSON.stringify(clip));
  const outline = await page.evaluate(() => [...document.querySelectorAll('[class*=copy], [class*=cut], [class*=marching]')].map((e) => e.className));
  console.log('copy/cut overlay elements:', outline);
  await page.screenshot({ path: `${SHOTS}/f6-01-cut.png`, clip: { x: 0, y: 140, width: 700, height: 200 } });
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('ArrowRight'); await k.press('ArrowRight');
  await k.press('Control+v');
  await page.waitForTimeout(300);
  console.log('after paste into new row', JSON.stringify(sum(await state(page))));
  console.log('sources now', await rowsOf(page, ['exp-00002', 'exp-00003'], 'description'));
  await page.screenshot({ path: `${SHOTS}/f6-02-paste-newrow.png` });
  await k.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after undo', JSON.stringify(sum(await state(page))));
  console.log('sources now', await rowsOf(page, ['exp-00002', 'exp-00003'], 'description'));
  // --- Ctrl+D on amount rows 5..8
  await (await cellR(page, 'exp-00005', 'amount')).click();
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown');
  await k.press('Control+d');
  await page.waitForTimeout(200);
  console.log('Ctrl+D amounts 5..8', await rowsOf(page, ['exp-00005', 'exp-00006', 'exp-00007', 'exp-00008'], 'amount'), 'url still', page.url());
  // single-row Ctrl+D copies from above
  await (await cellR(page, 'exp-00012', 'memo')).click();
  await k.press('Control+d');
  await page.waitForTimeout(150);
  console.log('Ctrl+D single memo 11->12', await rowsOf(page, ['exp-00011', 'exp-00012'], 'memo'));
  // --- Ctrl+Enter fill selection: category (select) and memo (text)
  await (await cellR(page, 'exp-00020', 'memo')).click();
  for (let i = 0; i < 4; i++) await k.press('Shift+ArrowDown');
  await k.type('Q4 trip');
  await k.press('Control+Enter');
  await page.waitForTimeout(200);
  console.log('Ctrl+Enter memo 20..24', await rowsOf(page, ['exp-00020', 'exp-00021', 'exp-00022', 'exp-00023', 'exp-00024', 'exp-00025'], 'memo'));
  await (await cellR(page, 'exp-00020', 'category')).click();
  for (let i = 0; i < 4; i++) await k.press('Shift+ArrowDown');
  await k.type('l');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/f6-03-select-fill.png` });
  await k.press('Control+Enter');
  await page.waitForTimeout(200);
  console.log('Ctrl+Enter category 20..24', await rowsOf(page, ['exp-00020', 'exp-00021', 'exp-00022', 'exp-00023', 'exp-00024'], 'category'));
  // --- Ctrl+; on an existing date and on the new row's date
  await (await cellR(page, 'exp-00030', 'date')).click();
  await k.press('Control+;');
  await page.waitForTimeout(150);
  console.log('Ctrl+; exp-00030 date', await rowsOf(page, ['exp-00030'], 'date'));
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Control+;');
  await page.waitForTimeout(200);
  console.log('Ctrl+; on new row date', JSON.stringify(sum(await state(page))));
  await page.screenshot({ path: `${SHOTS}/f6-04-today-newrow.png` });
  // --- Shift+Space on new row and on an existing row
  await k.press('Shift+Space');
  await page.waitForTimeout(150);
  console.log('Shift+Space on new row: bottom', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent));
  await (await cellR(page, 'exp-00040', 'memo')).click();
  await k.press('Shift+Space');
  await page.waitForTimeout(150);
  console.log('Shift+Space on row 40: bottom', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent));
  await k.press('Control+Space');
  await page.waitForTimeout(150);
  console.log('Ctrl+Space: bottom', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent));
  await k.press('Control+c');
  await page.waitForTimeout(150);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText());
  console.log('column copy lines', clip2.split('\n').length, 'last line', JSON.stringify(clip2.split('\n').slice(-2)));
  // Ctrl+R single cell: copy Receipt (left) into Memo
  await (await cellR(page, 'exp-00050', 'memo')).click();
  await k.press('Control+r');
  await page.waitForTimeout(200);
  console.log('Ctrl+R memo of row 50 ->', await rowsOf(page, ['exp-00050'], 'memo'), 'page alive', page.url());
  console.log('final', JSON.stringify(sum(await state(page))));
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
