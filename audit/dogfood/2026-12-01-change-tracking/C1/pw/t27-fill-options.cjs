const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({});
  const vals = () => page.evaluate(() => ['P-00006', 'P-00007', 'P-00008', 'P-00009', 'P-00010'].map((id) => window.__app.getRows().find((r) => r.id === id).stock));
  await L.clickCell(page, 'P-00006', 'stock');
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift'); // 2 セル(223, 123)
  await page.waitForTimeout(100);
  const fh = await page.locator('.ssg-fill-handle').boundingBox();
  const t = await L.cellBox(page, 'P-00010', 'stock');
  await page.mouse.move(fh.x + 4, fh.y + 4); await page.mouse.down();
  await page.mouse.move(fh.x + 4, t.y + t.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(250);
  console.log('after fill (series default for 2 numbers?)', await vals(), (await L.changes(page)).cellCount);
  await L.checkMarks(page, 'fill');
  const opt = page.locator('.ssg-fill-options');
  console.log('options btn', await opt.count());
  await opt.click(); await page.waitForTimeout(200);
  const items = await page.locator('.ssg-fill-menu [role=menuitemradio]').allInnerTexts();
  console.log('fill menu', items);
  await page.locator('.ssg-fill-menu [role=menuitemradio]', { hasText: 'コピー' }).click(); await page.waitForTimeout(250);
  console.log('after re-choose copy', await vals(), (await L.changes(page)).cellCount);
  await L.checkMarks(page, 'rechoose');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  console.log('after undo', await vals(), (await L.changes(page)).cellCount);
  await L.checkMarks(page, 'undo');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200);
  console.log('after redo', await vals(), (await L.changes(page)).cellCount);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
  await browser.close();
})();
