const { open } = require('./lib.cjs');
const { clickCell } = require('./cell.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const view = async () => g("const d = grid.getExportData({ scope: 'view', includeLabelRows: true, includeTotalRow: true }); return { keys: d.columns.map(c => c.key), rows: d.rows.map(r => r.map(c => c.value)) }");
  const pick = (v, r, ks) => Object.fromEntries(ks.map((k) => [k, v.rows[r][v.keys.indexOf(k)]]));
  let v = await view();
  console.log('row2 before', JSON.stringify(pick(v, 2, ['account', 'q4Actual', 'q4Var', 'fyActual', 'fyVar'])), 'total', JSON.stringify(pick(v, v.rows.length - 1, ['q4Actual', 'fyActual'])));
  await clickCell(page, 2, 'q4Actual');
  await page.keyboard.type('21000'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  v = await view();
  console.log('row2 after ', JSON.stringify(pick(v, 2, ['account', 'q4Actual', 'q4Var', 'fyActual', 'fyVar'])), 'total', JSON.stringify(pick(v, v.rows.length - 1, ['q4Actual', 'fyActual'])));
  // lock Q4 and try to edit
  await page.click('[data-testid="lock-q4"]'); await page.waitForTimeout(300);
  await clickCell(page, 3, 'q4Actual');
  await page.keyboard.type('999'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  v = await view();
  console.log('row3 after locked edit attempt', JSON.stringify(pick(v, 3, ['account', 'q4Actual'])));
  await page.click('[data-testid="lock-q4"]'); await page.waitForTimeout(300);
  // collapse Q4 (keep q4Actual), paste 3 cols at q3Actual row 5
  const before = await view();
  await g("grid.setColumnGroupOpen('q4', false)"); await page.waitForTimeout(300);
  await page.evaluate(() => navigator.clipboard.writeText('111\t222\t333\r\n444\t555\t666'));
  await clickCell(page, 5, 'q3Actual');
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  await shot('20-paste-q4-collapsed');
  console.log('sel after paste', JSON.stringify(await g('return grid.getSelection()')));
  await page.click('[data-testid="expand-all"]'); await page.waitForTimeout(300);
  v = await view();
  const ks = ['q3Actual', 'q3Var', 'q4Budget', 'q4Actual', 'q4Var'];
  console.log('row5 before', JSON.stringify(pick(before, 5, ks)), '\nrow5 after ', JSON.stringify(pick(v, 5, ks)));
  console.log('row6 before', JSON.stringify(pick(before, 6, ks)), '\nrow6 after ', JSON.stringify(pick(v, 6, ks)));
  // undo
  await clickCell(page, 8, 'owner');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  v = await view();
  console.log('row5 after undo', JSON.stringify(pick(v, 5, ks)));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
