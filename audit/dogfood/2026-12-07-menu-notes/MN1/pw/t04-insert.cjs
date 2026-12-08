const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const R = () => page.evaluate(() => window.__mn1.rows());
  const ids = async () => (await R()).map((r) => r.id);
  const ids0 = await ids();
  const around = (arr, id, k = 3) => { const i = arr.indexOf(id); return arr.slice(Math.max(0, i - k), i + k + 1); };
  // 3 行(part-10..12)を選び、範囲の中で「上に 3 行を挿入」
  await click(page, 'part-10', 'name');
  await click(page, 'part-12', 'name', { shift: true });
  await rightClick(page, 'part-11', 'name');
  console.log(JSON.stringify(await menuItems(page)));
  await clickMenu(page, '上に 3 行を挿入');
  let a = await ids();
  console.log('上に 3 行: 長さ', a.length, 'part-10 の周り', around(a, 'part-10', 4));
  console.log('bar', await bar(page));
  const active = await page.evaluate(() => document.querySelector('[aria-label="部品の在庫"] [aria-selected="true"], [aria-label="部品の在庫"] .ssg-body-cell--active')?.closest('[role="row"]')?.getAttribute('data-row-key'));
  console.log('アクティブの行', active);
  await page.screenshot({ path: '../shots/08-insert-above.png' });
  // 下に挿入(範囲の外 1 行)
  await rightClick(page, 'part-5', 'stock');
  await clickMenu(page, '下に行を挿入');
  a = await ids();
  console.log('下に 1 行: 長さ', a.length, 'part-5 の周り', around(a, 'part-5', 2));
  console.log('bar', await bar(page));
  // Ctrl+Z を 2 回
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  a = await ids();
  console.log('Ctrl+Z x2: 元と同じか', JSON.stringify(a) === JSON.stringify(ids0), a.length);
  // 行番号の右クリック(選んだ行の中)で削除
  await click(page, 'part-3', 'name');
  await click(page, 'part-4', 'name', { shift: true });
  const rh = await page.locator('[aria-label="部品の在庫"] [data-row-key="part-4"] [role="rowheader"]').first().boundingBox();
  await page.mouse.click(rh.x + rh.width / 2, rh.y + rh.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  console.log('行番号(選んだ行の中)', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '2 行を削除');
  a = await ids();
  console.log('2 行を削除: 長さ', a.length, 'part-3/4 ある?', a.includes('part-3'), a.includes('part-4'), a.slice(0, 5));
  console.log('bar', await bar(page));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  a = await ids();
  console.log('Ctrl+Z: 元と同じか', JSON.stringify(a) === JSON.stringify(ids0));
  // 列を選んでいるときの挿入
  const hdr = await page.locator('[aria-label="部品の在庫"] [role="columnheader"]').filter({ hasText: '品名' }).first().boundingBox();
  await page.mouse.click(hdr.x + 30, hdr.y + hdr.height / 2);
  await page.waitForTimeout(150);
  console.log('列を選んだ bar', await bar(page));
  await rightClick(page, 'part-6', 'name');
  console.log('列を選んだときの menu', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
