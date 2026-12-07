const { open, menuItems, rclick, click, closeMenu } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000');
  await click(page, 'T000005', 'dept');
  await click(page, 'T000007', 'memo', { shift: true });
  console.log('sel after shift-click', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getSelection())));
  await rclick(page, 'T000006', 'account');
  console.log(JSON.stringify(await menuItems(page)));
  console.log('menuOpen params', JSON.stringify(await page.evaluate(() => window.__mn3.menuOpens.slice(-1))));
  await closeMenu(page);
  // キーで範囲
  await click(page, 'T000005', 'dept');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  console.log('sel after shift-arrows', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getSelection())));
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: 'shots/menu-range-key.png' });
  await closeMenu(page);
  await browser.close();
})();
