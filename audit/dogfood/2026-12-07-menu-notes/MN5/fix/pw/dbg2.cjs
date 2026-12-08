const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup(process.argv[2] || '');
  await page.evaluate(() => { window.__pastes = []; document.addEventListener('paste', (e) => window.__pastes.push({ target: e.target.className, data: e.clipboardData?.getData('text/plain') }), true); });
  await L.clickCell(page, 'H-000005', 'staff');
  await L.clickCell(page, 'H-000007', 'category', { modifiers: ['Shift'] });
  console.log('after shift-click', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getSelection())));
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(200);
  console.log('ctrl+c clipboard', JSON.stringify(await L.readClipboard(page)));
  await L.clickCell(page, 'H-000020', 'staff');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  console.log('pastes', JSON.stringify(await page.evaluate(() => window.__pastes)));
  console.log('after ctrl+v', JSON.stringify((await L.rowsInfo(page, ['H-000020'])).pick["H-000020"]?.row?.staff));
  console.log('rowsChange', (await L.logOf(page, 'rowsChange')).length);
  console.log(logs.join('\n'));
  await browser.close();
})();
