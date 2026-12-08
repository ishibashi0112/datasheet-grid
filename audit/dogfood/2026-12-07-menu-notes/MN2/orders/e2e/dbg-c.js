const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch({});
  await L.gotoGrid(page, '/orders?fail=0');
  await page.evaluate(() => navigator.clipboard.writeText('A1\tB1\nA2\tB2'));
  await L.clickCell(page, 'o-15', 'customer');
  await L.clickCell(page, 'o-16', 'region', { modifiers: ['Shift'] });
  console.log('sel', JSON.stringify((await L.state(page)).selection));
  const b = await L.cellBox(page, 'o-16', 'customer');
  console.log('cell box', JSON.stringify(b));
  await L.clickCell(page, 'o-16', 'customer', { button: 'right' });
  await page.waitForTimeout(300);
  console.log('menus', await page.locator('[role="menu"]').count(), JSON.stringify(await L.menuItems(page)));
  await page.screenshot({ path: `${L.SHOTS}/dbg-c.png` });
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
