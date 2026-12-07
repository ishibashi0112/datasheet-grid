const L = require('./lib.cjs');
const rowById = (page, id) => page.evaluate((id) => window.__rows.find((r) => r.id === id), id);
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'name').click();
  await page.keyboard.type('ボルト');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  const first = await page.evaluate(() => window.__grid.getExportData ? null : null);
  const firstKey = await page.evaluate(() => window.__grid.getRowKey(0));
  console.log('count', (await L.counts(page)).shown, 'first row key', firstKey, JSON.stringify(await rowById(page, firstKey)));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  console.log('after ↓', JSON.stringify(await L.activeInfo(page)));
  await page.keyboard.type('Nut M10');
  await page.waitForTimeout(200);
  const editing = await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.className + ' value=' + document.activeElement?.value);
  console.log('typing starts edit:', editing, 'filter input value', await L.input(page, 'name').inputValue());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  console.log('after commit: row', JSON.stringify(await rowById(page, firstKey)), 'count', (await L.counts(page)).shown, 'row0 key now', await page.evaluate(() => window.__grid.getRowKey(0)), 'active', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  console.log('changes', JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys]) }; })));
  await page.screenshot({ path: '../shots/16a-after-edit.png' });
  // 2. 編集中に欄を押す
  await page.mouse.dblclick(560, 343); // 2 行目 単価
  await page.waitForTimeout(300);
  const key2 = await page.evaluate(() => window.__grid.getRowKey(1));
  const ed = await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.className);
  console.log('dblclick edit:', ed, 'key', key2, JSON.stringify(await rowById(page, key2)));
  await page.keyboard.press('Control+A');
  await page.keyboard.type('777');
  await L.input(page, 'stock').click();
  await page.waitForTimeout(300);
  console.log('after clicking filter while editing: row', JSON.stringify(await rowById(page, key2)), 'focus', JSON.stringify(await L.activeInfo(page)));
  await page.keyboard.type('>100');
  await page.waitForTimeout(1000);
  console.log('typed >100 in stock filter: state', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown, 'row', JSON.stringify(await rowById(page, key2)));
  // 3. 絞り込み中の編集で行が外れる: 在庫 >100 の行の在庫を 5 にする
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  const ac = await page.evaluate(() => window.__grid.getActiveCell());
  const key3 = await page.evaluate((r) => window.__grid.getRowKey(r), ac.row);
  console.log('↓ from stock filter: active', JSON.stringify(ac), 'key', key3, JSON.stringify(await rowById(page, key3)));
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1000);
  console.log('after stock=5: row', JSON.stringify(await rowById(page, key3)), 'count', (await L.counts(page)).shown, 'active', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), 'row0', await page.evaluate(() => window.__grid.getRowKey(0)));
  console.log('changes', JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys]) }; })));
  // undo
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(1000);
  console.log('after undo: row', JSON.stringify(await rowById(page, key3)), 'count', (await L.counts(page)).shown);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
