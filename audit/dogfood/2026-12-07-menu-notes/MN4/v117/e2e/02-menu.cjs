const { open, cellCenter, rowHeaderCenter, waitLoaded, menuItems } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // 1) 範囲の外のセルを右クリック(選択なし)
  let c = await cellCenter(page, 3, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('A 選択なしでセル(3,name)の右クリック:', JSON.stringify(await menuItems(page), null, 0));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/02-menu-cell.png' });
  console.log('state after right click:', JSON.stringify(await page.evaluate(() => ({ a: window.__app.gridRef.current.getActiveCell(), s: window.__app.gridRef.current.getSelection() }))));
  await page.keyboard.press('Escape');
  // 2) メモのあるセル (2,name)
  c = await cellCenter(page, 2, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('B メモのあるセル(2,name):', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // 3) 見るだけのメモ (3,creditLimit)
  c = await cellCenter(page, 3, 'creditLimit');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('C 見るだけのメモ(3,creditLimit):', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // 4) 範囲を選んで中を右クリック
  const a = await cellCenter(page, 4, 'name');
  const b = await cellCenter(page, 6, 'kana');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(200);
  c = await cellCenter(page, 5, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('D 範囲(4-6 × name-kana)の中(5,kana):', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/02-menu-range.png' });
  await page.keyboard.press('Escape');
  // 5) 範囲の外 (10, region)
  c = await cellCenter(page, 10, 'region');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('E 範囲の外(10,region):', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // 6) 行番号
  const h = await rowHeaderCenter(page, 8);
  await page.mouse.click(h.x, h.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('F 行番号(8):', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/02-menu-rowheader.png' });
  await page.keyboard.press('Escape');
  // 7) 読み取り専用の列 (code)
  c = await cellCenter(page, 7, 'code');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('G 読み取り専用の列(7,code):', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // 8) メールの列
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, window.__app.gridRef.current.getColIndex('email')));
  await page.waitForTimeout(300);
  c = await cellCenter(page, 7, 'email');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('H メールの列(7,email):', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/02-menu-email.png' });
  await page.keyboard.press('Escape');
  // 9) 空の日付 (17, lastOrderAt)
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, 0));
  await page.waitForTimeout(300);
  c = await cellCenter(page, 17, 'lastOrderAt');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('I 空のセル(17,lastOrderAt):', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
