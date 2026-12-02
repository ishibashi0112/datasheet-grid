// Paste 5 rows from "Excel" into the new row; undo; paste into the middle of the new row with a draft.
const { open, reset, SHOTS, printLogs, state } = require('./lib');
const sum = (s) => ({ rowsLen: s.rowsLen, newRow: s.newRow, bar: s.bar, active: s.active && `${s.active.row?.slice(0, 9)}/${s.active.col}`, added: s.changes.added.map((a) => `${a.row.date}|${a.row.category}|${a.row.description}|${a.row.amount}|${a.row.taxCode}|${a.row.receipt}|${a.row.memo}`) });
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({});
  const k = page.keyboard;
  const tsv = [
    ['2026/11/25', 'Travel', 'Train to 横浜', '1,200', '10%', 'TRUE', '田中様 同行'],
    ['2026/11/26', 'Meals', 'Lunch meeting', '3,480', '8% (reduced)', 'TRUE', ''],
    ['2026/11/26', 'Lodging', 'Hotel 横浜', '12800', '10%', 'FALSE', 'receipt pending'],
    ['2026/11/27', 'Supplies', 'Pens', '¥550', '10%', 'TRUE', ''],
    ['2026/11/27', 'Unknown cat', 'Misc', 'abc', 'Exempt', 'TRUE', 'bad values'],
  ].map((r) => r.join('\t')).join('\r\n') + '\r\n';
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsv);
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Control+v');
  await page.waitForTimeout(400);
  const s = await state(page);
  console.log('after paste', JSON.stringify(sum(s), null, 1));
  console.log('createRow calls', await page.evaluate(() => window.__createCount));
  console.log('invalid cells', JSON.stringify(await page.evaluate(() => window.__grid.getInvalidCells().map((c) => `${String(c.rowKey).slice(0, 8)}:${c.columnKey}`))));
  await page.screenshot({ path: `${SHOTS}/f10-01-paste.png` });
  await k.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after undo', JSON.stringify(sum(await state(page))));
  // paste a single line while a draft exists in the new row (paste into the draft's Memo cell)
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Tab'); await k.press('Tab'); await k.type('Draft before paste'); await k.press('Tab');
  await page.evaluate(() => navigator.clipboard.writeText('4,400'));
  await k.press('Control+v');
  await page.waitForTimeout(300);
  console.log('paste 1 cell into draft amount', JSON.stringify(sum(await state(page))));
  await page.evaluate(() => navigator.clipboard.writeText('a\r\nb\r\n'));
  await k.press('Tab'); await k.press('Tab'); await k.press('Tab'); // memo
  await k.press('Control+v');
  await page.waitForTimeout(300);
  console.log('paste 2 lines into draft memo', JSON.stringify(sum(await state(page)), null, 1));
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
