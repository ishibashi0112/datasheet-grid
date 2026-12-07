const { open, cellCenter, waitLoaded, menuItems, clickMenu } = require('./lib.cjs');
const writes = (page) => page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').map((e) => ({ n: e.updates.length, first: e.updates[0]?.rowKey, last: e.updates.at(-1)?.rowKey, result: e.result })));
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(1200);
  // Ctrl+A → 右クリック → コピー
  let c = await cellCenter(page, 3, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Control+a');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('1 Ctrl+A のメニュー:', JSON.stringify(await menuItems(page)));
  await clickMenu(page, 'コピー');
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('   コピーの行数:', clip.split('\n').length, ' loaded counts:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getRowCounts())));
  // 0..5000 の 1 列を選んで内容を消す(読み込んでいない行を含む)
  await page.evaluate(() => window.__app.gridRef.current.selectRange({ start: { row: 0, col: 10 }, end: { row: 5000, col: 10 } }));
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, 10));
  await page.waitForTimeout(400);
  c = await cellCenter(page, 2, 'memo');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('2 0..5000 の範囲のメニュー:', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '内容を消す');
  await page.waitForTimeout(1500);
  console.log('   updateRows:', JSON.stringify(await writes(page)));
  // 範囲の中で 1 セルを貼る(範囲いっぱいに広がる?)
  await page.evaluate(() => navigator.clipboard.writeText('一括'));
  await page.evaluate(() => window.__app.gridRef.current.selectRange({ start: { row: 0, col: 10 }, end: { row: 299, col: 10 } }));
  c = await cellCenter(page, 2, 'memo');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(1500);
  console.log('3 1 セルを 300 行の範囲に貼る updateRows:', JSON.stringify((await writes(page)).at(-1)));
  // 同じことをキーで
  await page.evaluate(() => navigator.clipboard.writeText('一括2'));
  await page.evaluate(() => window.__app.gridRef.current.selectRange({ start: { row: 0, col: 10 }, end: { row: 299, col: 10 } }));
  await page.evaluate(() => window.__app.gridRef.current.focus());
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(1500);
  console.log('4 キーで同じこと updateRows:', JSON.stringify((await writes(page)).at(-1)));
  console.log(logs.join('\n'));
  await browser.close();
})();
