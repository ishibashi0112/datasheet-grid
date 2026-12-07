const { open, menuItems, rightClick, click } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open({ dsf: 2 });
  await page.getByRole('button', { name: 'ダーク' }).click();
  await page.waitForTimeout(500);
  await rightClick(page, 'part-2', 'memo');
  console.log('menu 1', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  await page.evaluate(() => { Object.defineProperty(navigator.clipboard, 'readText', { value: undefined, configurable: true }); });
  await rightClick(page, 'part-2', 'memo');
  console.log('menu 2', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.screenshot({ path: '../shots/25-dark-menu.png' });
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
