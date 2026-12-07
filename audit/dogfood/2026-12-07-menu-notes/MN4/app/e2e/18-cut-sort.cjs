const { open, cellCenter, waitLoaded, clickMenu } = require('./lib.cjs');
const lastWrite = (page) => page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').at(-1)?.updates.map((u) => ({ k: u.rowKey, ch: u.changes.map((c) => `${c.columnKey}:${c.previousValue}→${c.newValue}`) })));
const via = process.argv[2] || 'menu';
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // 行 10(地域=関東)の地域を切り取る
  const keyAt = (i) => page.evaluate((i) => window.__app.gridRef.current.getRowKey(i), i);
  const regionAt = (i) => page.evaluate((i) => window.__app.gridRef.current.getExportData({ rows: { start: i, count: 1 }, includeRowKeys: true }).rows[0]?.[3]?.text, i);
  console.log('切り取る行: view 9 key', await keyAt(9), 'region', await regionAt(9));
  let c = await cellCenter(page, 10, 'region');
  if (via === 'menu') {
    await page.mouse.click(c.x, c.y, { button: 'right' });
    await clickMenu(page, '切り取り');
  } else {
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Control+x');
  }
  await page.waitForTimeout(200);
  // 地域で並べ替える(条件が変わる → 行が入れ替わる)
  await page.evaluate(() => window.__app.gridRef.current.applyState({ sort: [{ columnKey: 'region', direction: 'asc' }] }));
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('並べ替えた後: view 9 key', await keyAt(9), 'region', await regionAt(9), ' cut overlay?', await page.evaluate(() => !!document.querySelector('.ssg-copy-range-overlay')));
  // 別の所(view 30 の地域)へ貼る
  const target = await keyAt(12);
  c = await cellCenter(page, target, 'kana');
  if (via === 'menu') {
    await page.mouse.click(c.x, c.y, { button: 'right' });
    await clickMenu(page, '貼り付け');
  } else {
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Control+v');
  }
  await page.waitForTimeout(1500);
  console.log(via, '貼った先 key', target, ' updateRows:', JSON.stringify(await lastWrite(page)));
  console.log(logs.join('\n'));
  await browser.close();
})();
