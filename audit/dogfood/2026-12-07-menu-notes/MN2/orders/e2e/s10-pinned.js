const L = require('./lib');
(async () => {
  const { browser, page } = await L.launch({ viewport: { width: 800, height: 700 }, dpr: 1 });
  await L.gotoGrid(page, '/orders?fail=0');
  await page.evaluate(() => window.__mn2.handle().setScrollPosition({ left: 400 }));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'o-3', 'orderNo');
  await page.keyboard.press('Shift+F2');
  await page.getByRole('textbox', { name: 'Note text' }).waitFor(); await page.waitForTimeout(150);
  await page.keyboard.type('Pinned column note');
  await page.screenshot({ path: `${L.SHOTS}/s10-pinned-note.png` });
  await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  // horizontal scroll with mark on pinned col and on a center col
  await L.clickCell(page, 'o-4', 'status');
  await page.keyboard.press('Shift+F2');
  await page.getByRole('textbox', { name: 'Note text' }).waitFor(); await page.waitForTimeout(150);
  await page.keyboard.type('center col note');
  await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__mn2.handle().setScrollPosition({ left: 150 }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${L.SHOTS}/s10-pinned-marks.png` });
  // menu on the pinned cell
  await L.clickCell(page, 'o-3', 'orderNo', { button: 'right' });
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await L.menuItems(page)));
  await page.screenshot({ path: `${L.SHOTS}/s10-pinned-menu.png` });
  await browser.close();
})();
