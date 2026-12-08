const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const notif = (page) => page.evaluate(() => [...document.querySelectorAll('.mantine-Notification-root')].map((n) => n.textContent));
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const R = () => page.evaluate(() => window.__mn1.rows());
  const rows0 = await R();
  // 2 セルを直す
  await click(page, 'part-2', 'memo');
  await page.keyboard.type('修正1');
  await page.keyboard.press('Enter');
  await click(page, 'part-2', 'unitPrice');
  await page.keyboard.type('999');
  await page.keyboard.press('Enter');
  await click(page, 'part-3', 'memo');
  await page.keyboard.type('修正2');
  await page.keyboard.press('Enter');
  console.log('bar', await bar(page));
  await rightClick(page, 'part-2', 'memo');
  console.log('未保存のセル', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: '../shots/24-revert-items.png' });
  await clickMenu(page, 'このセルの変更を取り消す');
  let r = await R();
  console.log('セルの取り消し: memo', r.find((x) => x.id === 'part-2').memo, 'price', r.find((x) => x.id === 'part-2').unitPrice, await bar(page));
  await rightClick(page, 'part-3', 'name');
  console.log('未保存のない列(同じ行に未保存)', JSON.stringify((await menuItems(page)).filter((x) => x.includes('取り消す'))));
  await page.keyboard.press('Escape');
  // 行番号
  const rh = await page.locator('[aria-label="部品の在庫"] [data-row-key="part-2"] [role="rowheader"]').first().boundingBox();
  await page.mouse.click(rh.x + 20, rh.y + 10, { button: 'right' });
  await page.waitForTimeout(250);
  console.log('行番号(未保存あり)', JSON.stringify((await menuItems(page)).filter((x) => x.includes('取り消す'))));
  await page.keyboard.press('Escape');
  // 範囲
  await click(page, 'part-2', 'unitPrice');
  await click(page, 'part-3', 'memo', { shift: true });
  await rightClick(page, 'part-3', 'memo');
  console.log('範囲', JSON.stringify((await menuItems(page)).filter((x) => x.includes('取り消す'))));
  await clickMenu(page, '選択範囲の変更を取り消す');
  console.log('範囲の取り消し後', await bar(page));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z で戻る', await bar(page));
  // 保存: 失敗 → 成功
  await rightClick(page, 'part-5', 'name');
  await clickMenu(page, '行を削除'); // part-5 は在庫のメモ(readOnly)あり
  await rightClick(page, 'part-6', 'name');
  await clickMenu(page, '上に行を挿入');
  console.log('保存前', await bar(page), await page.getByTestId('save').textContent());
  await page.evaluate(() => window.__mn1.setFailMode('always'));
  await page.getByTestId('save').click();
  await page.waitForTimeout(1200);
  console.log('失敗後', await bar(page), JSON.stringify(await notif(page)));
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  await page.getByTestId('save').click();
  await page.waitForTimeout(2200);
  console.log('成功後', await bar(page), JSON.stringify(await notif(page)), 'notes', JSON.stringify(await page.evaluate(() => window.__mn1.notes().map((n) => n.rowKey + '/' + n.columnKey))));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('保存後の Ctrl+Z', await bar(page), 'part-5 ある?', (await R()).some((x) => x.id === 'part-5'), 'part-5 のメモの印', await page.evaluate(() => document.querySelector('[aria-label="部品の在庫"] [data-row-key="part-5"] [data-ssg-col-key="stock"]')?.className));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
