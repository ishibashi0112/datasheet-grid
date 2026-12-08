const { open, menuItems, rightClick, click } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open();
  // 1 セルを右クリック(範囲なし)
  await rightClick(page, 'part-2', 'name');
  console.log('単一セル(選択なし)', JSON.stringify(await menuItems(page), null, 0));
  await page.screenshot({ path: '../shots/02-menu-cell.png' });
  const menuHtml = await page.evaluate(() => document.querySelector('[role="menu"]')?.outerHTML.slice(0, 3000));
  console.log(menuHtml);
  await page.keyboard.press('Escape');
  // 行番号の右クリック
  const rh = await page.locator('[aria-label="部品の在庫"] [data-row-key="part-3"] [role="rowheader"]').first().boundingBox();
  console.log('rowheader box', rh);
  await page.mouse.click(rh.x + rh.width / 2, rh.y + rh.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  console.log('行番号', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '../shots/03-menu-rowheader.png' });
  await page.keyboard.press('Escape');
  // 範囲 3 行を選んで中を右クリック
  await click(page, 'part-4', 'name');
  await click(page, 'part-6', 'unitPrice', { shift: true }); console.log('bar', await require('./common.cjs').bar(page));
  await rightClick(page, 'part-5', 'category');
  console.log('範囲の中', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '../shots/04-menu-in-range.png' });
  await page.keyboard.press('Escape');
  await rightClick(page, 'part-9', 'category');
  console.log('範囲の外', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // 在庫 0 のセル(列の cellNote)
  await rightClick(page, 'part-4', 'stock');
  console.log('cellNote のセル', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // 読み取り専用メモのセル
  await rightClick(page, 'part-5', 'stock');
  console.log('readOnly のメモ', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  // メモのあるセル
  await rightClick(page, 'part-1', 'name');
  console.log('メモのあるセル', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '../shots/05-menu-note.png' });
  await page.keyboard.press('Escape');
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
