const { open, verifyRendered, cellAtHeader, visibleRows } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'store';
  const { browser, page, logs } = await open(`http://localhost:5685/?mode=${mode}&delay=300&savefail=0`);
  const log = (...a) => console.log(...a);
  const info = () => page.evaluate(() => window.__pg5.grid().getPageInfo());
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__pg5.grid().setPage(2));
  await page.waitForTimeout(300);
  // 3 ページ目で 1 つ直す(未保存の印)
  let c = await cellAtHeader(page, 104, 'customer');
  const editedKey = c.key;
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+A'); await page.keyboard.type('編集 花子'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  // 外から 103 行目(index 102)のメモを変える
  await page.evaluate(() => window.__pg5.mutate(102, '外から変えた'));
  await page.waitForTimeout(300);
  log('after mutate: page', (await info()).page, 'cell 103 memo', (await cellAtHeader(page, 103, 'memo'))?.text, 'verify', JSON.stringify((await verifyRendered(page)).problems));
  // 先頭に 1 行足す → 3 ページ目の中身が 1 行ずれる
  await page.evaluate(() => window.__pg5.prepend({ id: 9001, code: 'R-299999', date: '2026-11-30', slot: '11:30', customer: '新規 予約', shop: '渋谷店', people: 2, memo: '' }));
  await page.waitForTimeout(300);
  const vr = await visibleRows(page);
  log('after prepend: page', JSON.stringify(await info()), 'first row header/key', vr[0]?.header, vr[0]?.key, 'unsaved marks', JSON.stringify(vr.filter((r) => r.unsaved.length).map((r) => [r.header, r.key, r.unsaved])), 'edited key', editedKey, 'verify', JSON.stringify((await verifyRendered(page)).problems));
  log('changes', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getChanges().rows.map((r) => r.rowKey + ':' + r.columnKeys))));
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 250)).join('\n'));
  await browser.close();
})();
