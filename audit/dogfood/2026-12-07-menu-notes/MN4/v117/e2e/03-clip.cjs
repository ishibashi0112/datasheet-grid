const { open, cellCenter, rowHeaderCenter, waitLoaded, menuItems, clickMenu } = require('./lib.cjs');
const cellText = (page, rowKey, colKey) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`)?.textContent, [String(rowKey), colKey]);
const writes = (page) => page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows'));
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // 範囲 4-6 × name..kana を選ぶ
  const a = await cellCenter(page, 4, 'name');
  const b = await cellCenter(page, 6, 'kana');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  // 範囲の中でコピー
  let c = await cellCenter(page, 5, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, 'コピー');
  await page.waitForTimeout(200);
  console.log('1 コピー(範囲の中) clipboard:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // 範囲の外 (10, region) でコピー
  c = await cellCenter(page, 10, 'region');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, 'コピー');
  await page.waitForTimeout(200);
  console.log('2 コピー(範囲の外 10,region) clipboard:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  console.log('   選択は変わらない?', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getSelection())));
  // 行番号でコピー
  const h = await rowHeaderCenter(page, 8);
  await page.mouse.click(h.x, h.y, { button: 'right' });
  await clickMenu(page, 'コピー');
  await page.waitForTimeout(200);
  console.log('3 コピー(行番号 8) clipboard:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));

  // 切り取り(範囲の中)→ 別の所でメニューの貼り付け
  await page.evaluate(() => { window.__app.serverControls.minDelay = 300; window.__app.serverControls.maxDelay = 400; });
  const before = { n4: await cellText(page, 4, 'name'), k4: await cellText(page, 4, 'kana'), n20: await cellText(page, 12, 'name') };
  c = await cellCenter(page, 4, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '切り取り');
  await page.waitForTimeout(200);
  console.log('4 切り取り clipboard:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/03-cut.png' });
  c = await cellCenter(page, 12, 'name');
  await page.mouse.click(c.x, c.y); // 1 つのセルを選ぶ
  await page.mouse.click(c.x, c.y, { button: 'right' });
  console.log('   貼る前のメニュー:', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(150);
  console.log('   貼った直後: 12-14 name/kana', [await cellText(page, 12, 'name'), await cellText(page, 12, 'kana'), await cellText(page, 14, 'name'), await cellText(page, 14, 'kana')], ' 元 4:', [await cellText(page, 4, 'name'), await cellText(page, 4, 'kana')]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/03-paste.png' });
  console.log('   保存の後:', [await cellText(page, 12, 'name'), await cellText(page, 14, 'kana')], ' 元 4:', [await cellText(page, 4, 'name'), await cellText(page, 4, 'kana')]);
  console.log('   updateRows:', JSON.stringify(await writes(page)));
  console.log('   サーバーの行 4 / 12:', JSON.stringify(await page.evaluate(() => [window.__app.getServerCustomer(4), window.__app.getServerCustomer(12)].map((r) => ({ name: r.name, kana: r.kana })))));
  console.log('   before:', JSON.stringify(before));
  // Ctrl+Z (serverSide は元に戻すが無い)
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  console.log('5 Ctrl+Z の後 12 name:', await cellText(page, 12, 'name'), ' updateRows 件数', (await writes(page)).length);
  // 内容を消す(範囲の外 = 1 セル)
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, window.__app.gridRef.current.getColIndex('memo')));
  await page.waitForTimeout(400);
  c = await cellCenter(page, 9, 'memo');
  const m9 = await cellText(page, 9, 'memo');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '内容を消す');
  await page.waitForTimeout(1000);
  console.log('6 内容を消す 9 memo:', JSON.stringify(m9), '→', JSON.stringify(await cellText(page, 9, 'memo')), ' last write:', JSON.stringify((await writes(page)).at(-1)));
  // 読み取り専用の列に貼る
  await page.evaluate(() => navigator.clipboard.writeText('ZZZ'));
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, 0));
  await page.waitForTimeout(300);
  const nw = (await writes(page)).length;
  c = await cellCenter(page, 7, 'code');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  console.log('7 読み取り専用の列 (7,code) のメニュー:', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(800);
  console.log('   貼り付けの後:', await cellText(page, 7, 'code'), ' 書き込み増えた?', (await writes(page)).length - nw);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/03-readonly-paste.png' });
  c = await cellCenter(page, 7, 'code');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '切り取り');
  await page.waitForTimeout(300);
  console.log('   切り取り(読み取り専用) clipboard:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
