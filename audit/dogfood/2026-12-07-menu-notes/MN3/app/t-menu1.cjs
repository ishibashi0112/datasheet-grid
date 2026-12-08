const { open, menuItems, rclick, click, rowHeaderBox, activeInfo, closeMenu } = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || 'rows=2000';
  const { browser, page, logs } = await open(q);
  const out = {};
  // 1) 範囲なしでセルの右クリック
  await click(page, 'T000002', 'memo');
  await rclick(page, 'T000002', 'memo');
  out.cellMemoWithNote = await menuItems(page);
  await page.screenshot({ path: 'shots/menu-cell.png' });
  await closeMenu(page);
  await rclick(page, 'T000005', 'amount');
  out.cellAmountNoNote = await menuItems(page);
  await closeMenu(page);
  // 2) 範囲(T000005〜T000007 × 部門..摘要)の中を右クリック
  await click(page, 'T000005', 'dept');
  await click(page, 'T000007', 'memo', { shift: true });
  await rclick(page, 'T000006', 'account');
  out.insideRange = await menuItems(page);
  await page.screenshot({ path: 'shots/menu-inside.png' });
  await closeMenu(page);
  // 3) 範囲の外
  await rclick(page, 'T000010', 'person');
  out.outsideRange = await menuItems(page);
  await closeMenu(page);
  // 4) 行番号
  const b = await rowHeaderBox(page, 'T000006');
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  out.rowHeaderInRange = await menuItems(page);
  await closeMenu(page);
  const b2 = await rowHeaderBox(page, 'T000012');
  await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  out.rowHeaderOutside = await menuItems(page);
  await closeMenu(page);
  // 5) readOnly のメモのセル
  await rclick(page, 'T000004', 'status');
  out.readOnlyNote = await menuItems(page);
  await closeMenu(page);
  // 6) キーで開く
  await click(page, 'T000003', 'amount');
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  out.keyOpen = await menuItems(page);
  out.keyOpenFocus = await activeInfo(page);
  await page.screenshot({ path: 'shots/menu-key.png' });
  await closeMenu(page);
  out.afterEscFocus = await activeInfo(page);
  console.log(JSON.stringify(out, null, 1));
  console.log('menuOpens', JSON.stringify(await page.evaluate(() => window.__mn3.menuOpens.slice(-3))));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
