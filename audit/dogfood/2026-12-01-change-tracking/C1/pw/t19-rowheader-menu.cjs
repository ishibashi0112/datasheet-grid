const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const menu = async () => page.locator('.ssg-menu-panel [role=menuitem]').allInnerTexts();
  await L.typeInto(page, 'P-00002', 'price', '1');
  await L.typeInto(page, 'P-00002', 'stock', '2');
  await L.typeInto(page, 'P-00003', 'price', '3');
  await L.typeInto(page, 'P-00003', 'stock', '4');
  await L.typeInto(page, 'P-00005', 'stock', '5');
  // 単価の P-00002..P-00003 を選ぶ
  await L.clickCell(page, 'P-00002', 'price');
  await L.clickCell(page, 'P-00003', 'price', { shift: true });
  log('selection before', JSON.stringify(await page.evaluate(() => window.__grid.current.getSelection())));
  const rh = await page.locator('[data-row-key="P-00002"] .ssg-row-header-cell').first().boundingBox();
  await page.mouse.click(rh.x + rh.width / 2, rh.y + rh.height / 2, { button: 'right' }); await page.waitForTimeout(200);
  log('selection after right-click rowheader', JSON.stringify(await page.evaluate(() => window.__grid.current.getSelection())));
  log('menu', await menu());
  await L.shot(page, '19-rowheader-menu', { clip: { x: 0, y: 150, width: 700, height: 350 } });
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: '選択範囲' }).click(); await page.waitForTimeout(150);
  log('after revert range from rowheader', (await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  // 行番号を右クリック(範囲の外の行)
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  await L.clickCell(page, 'P-00002', 'price');
  await L.clickCell(page, 'P-00003', 'price', { shift: true });
  const rh5 = await page.locator('[data-row-key="P-00005"] .ssg-row-header-cell').first().boundingBox();
  await page.mouse.click(rh5.x + rh5.width / 2, rh5.y + rh5.height / 2, { button: 'right' }); await page.waitForTimeout(200);
  log('menu on rowheader outside range', await menu(), JSON.stringify(await page.evaluate(() => window.__grid.current.getSelection())));
  await page.keyboard.press('Escape');
  // 行番号のクリック(左)で行を選んで右クリック
  await page.mouse.click(rh.x + rh.width / 2, rh.y + rh.height / 2); await page.waitForTimeout(100);
  log('selection after rowheader click', JSON.stringify(await page.evaluate(() => window.__grid.current.getSelection())));
  await page.mouse.click(rh.x + rh.width / 2, rh.y + rh.height / 2, { button: 'right' }); await page.waitForTimeout(200);
  log('menu', await menu());
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: '選択範囲' }).click(); await page.waitForTimeout(150);
  log('after revert row-selected range', (await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
