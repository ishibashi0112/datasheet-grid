const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const rhClick = async (page, rk) => { const rh = await page.locator(`[aria-label="部品の在庫"] [data-row-key="${rk}"] [role="rowheader"]`).first().boundingBox(); await page.mouse.click(rh.x + 20, rh.y + 10, { button: 'right' }); await page.waitForTimeout(250); };
(async () => {
  const { browser, page, consoleMsgs } = await open();
  // 列を選んで行番号を右クリック
  const hdr = await page.locator('[aria-label="部品の在庫"] [role="columnheader"]').filter({ hasText: '品名' }).first().boundingBox();
  await page.mouse.click(hdr.x + 30, hdr.y + hdr.height / 2);
  await page.waitForTimeout(150);
  await rhClick(page, 'part-5');
  console.log('列を選んで行番号', JSON.stringify((await menuItems(page)).filter((x) => x.includes('行'))));
  await page.keyboard.press('Escape');
  // 全選択(Ctrl+A)で行番号
  await click(page, 'part-2', 'name');
  await page.keyboard.press('Control+a');
  await rhClick(page, 'part-5');
  console.log('全選択で行番号', JSON.stringify((await menuItems(page)).filter((x) => x.includes('行'))));
  await page.keyboard.press('Escape');
  // 行番号をドラッグして 3 行を選び、その中の行番号を右クリック
  await click(page, 'part-2', 'name');
  const a = await page.locator('[aria-label="部品の在庫"] [data-row-key="part-3"] [role="rowheader"]').first().boundingBox();
  const b = await page.locator('[aria-label="部品の在庫"] [data-row-key="part-5"] [role="rowheader"]').first().boundingBox();
  await page.mouse.move(a.x + 20, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 20, b.y + 10, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(150);
  console.log('行番号で選んだ', await bar(page));
  await rhClick(page, 'part-4');
  console.log('その中の行番号', JSON.stringify((await menuItems(page)).filter((x) => x.includes('行'))));
  const n = await logLen(page);
  await clickMenu(page, '内容を消す');
  const r = await page.evaluate(() => window.__mn1.rows().slice(1, 6).map((x) => [x.id, x.partNo, x.name, x.status]));
  console.log('行の内容を消す', JSON.stringify(r));
  await page.keyboard.press('Control+z');
  // 固定列と中央をまたぐ範囲
  await click(page, 'part-3', 'partNo');
  await click(page, 'part-5', 'category', { shift: true });
  await rightClick(page, 'part-4', 'partNo');
  await clickMenu(page, 'コピー');
  console.log('固定列をまたぐコピー', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // 右固定の列(範囲の外)
  await rightClick(page, 'part-9', 'status');
  console.log('右固定の列(外)', JSON.stringify((await menuItems(page)).filter((x) => x.includes('行') || x.includes('絞り'))));
  await clickMenu(page, '内容を消す');
  console.log('状態を消した', await page.evaluate(() => JSON.stringify(window.__mn1.rows().find((x) => x.id === 'part-9').status)));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
