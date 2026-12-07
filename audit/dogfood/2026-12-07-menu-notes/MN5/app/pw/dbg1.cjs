const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup(process.argv[2] || '');
  await L.clickCell(page, 'H-000005', 'staff');
  await page.waitForTimeout(150);
  console.log('after click', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getSelection())));
  await L.clickCell(page, 'H-000007', 'category', { modifiers: ['Shift'] });
  await page.waitForTimeout(150);
  console.log('after shift-click', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getSelection())));
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(200);
  console.log('ctrl+c clipboard', JSON.stringify(await L.readClipboard(page)));
  await L.rightClickCell(page, 'H-000006', 'staff');
  console.log('menu', JSON.stringify(await L.menuItems(page)));
  await L.chooseMenu(page, 'コピー');
  console.log('menu copy clipboard', JSON.stringify(await L.readClipboard(page)));
  console.log('after menu sel', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getSelection())));
  // keyboard paste
  await L.writeClipboard(page, 'XX1\tYY1');
  await L.clickCell(page, 'H-000020', 'staff');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  console.log('after ctrl+v', JSON.stringify((await L.rowsInfo(page, ['H-000020'])).pick));
  console.log('rowsChange', (await L.logOf(page, 'rowsChange')).length);
  console.log(logs.join('\n'));
  await browser.close();
})();
