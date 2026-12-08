const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch({});
  await L.gotoGrid(page, '/orders?fail=0');
  const before = await L.rows(page);
  // 1,001-row range (rows 0..1000, customer..region), right-click inside on a visible row
  await page.evaluate(() => window.__mn2.handle().selectRange({ start: { row: 0, col: 0 }, end: { row: 1000, col: 2 } }));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'o-3', 'customer', { button: 'right' });
  await page.waitForTimeout(300);
  console.log('1001 rows:', JSON.stringify((await L.menuItems(page)).slice(0, 9)));
  // clear contents on the range incl. read-only orderNo
  let t = Date.now();
  await L.clickMenuItem(page, 'Clear contents');
  await page.waitForTimeout(100);
  await page.waitForFunction(() => window.__mn2.rowsChanges.length >= 1, null, { timeout: 10000 });
  const clearMs = Date.now() - t;
  let r = await L.rows(page);
  const okRO = r.slice(0, 1001).every((x, i) => x.orderNo === before[i].orderNo);
  const cleared = r.slice(0, 1001).every((x) => x.customer === '' || x.customer == null);
  const untouched = r.slice(1001).every((x, i) => JSON.stringify(x) === JSON.stringify(before[1001 + i]));
  console.log(`clear 1001x3 in ${clearMs}ms: orderNo kept ${okRO}, customer cleared ${cleared}, region sample ${JSON.stringify(r[0].region)}, others untouched ${untouched}`);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  r = await L.rows(page);
  console.log('undo restores', r.every((x, i) => JSON.stringify(x) === JSON.stringify(before[i])));
  // delete 1001 rows
  await page.evaluate(() => window.__mn2.handle().selectRange({ start: { row: 0, col: 0 }, end: { row: 1000, col: 2 } }));
  await page.waitForTimeout(200);
  await L.clickCell(page, 'o-3', 'customer', { button: 'right' });
  await page.waitForTimeout(300);
  t = Date.now();
  await L.clickMenuItem(page, 'Delete 1001 rows');
  await page.waitForFunction(() => window.__mn2.rowsChanges.length >= 3, null, { timeout: 10000 });
  const delMs = Date.now() - t;
  r = await L.rows(page);
  console.log(`delete 1001 rows in ${delMs}ms: len ${r.length}, first now ${r[0].id}`);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  r = await L.rows(page);
  console.log('undo restores', r.length, r.every((x, i) => JSON.stringify(x) === JSON.stringify(before[i])));
  // exactly 1000 rows -> insert enabled
  await page.evaluate(() => window.__mn2.handle().selectRange({ start: { row: 0, col: 1 }, end: { row: 999, col: 1 } }));
  await page.waitForTimeout(200);
  await L.clickCell(page, 'o-3', 'customer', { button: 'right' });
  await page.waitForTimeout(300);
  console.log('1000 rows:', JSON.stringify((await L.menuItems(page)).filter((i) => /Insert|Delete/.test(i))));
  t = Date.now();
  await L.clickMenuItem(page, 'Insert 1000 rows above');
  await page.waitForFunction(() => window.__mn2.rowsChanges.length >= 5, null, { timeout: 10000 });
  r = await L.rows(page);
  console.log(`insert 1000 above in ${Date.now() - t}ms: len ${r.length}, first ${r[0].id}, row 1000 ${r[1000].id}, active ${JSON.stringify(await page.evaluate(() => window.__mn2.handle().getActiveCell()))}`);
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
