const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch({ mac: process.env.MAC === '1' });
  await L.gotoGrid(page, '/orders');
  await L.clickCell(page, 'o-1', 'amount');
  await page.keyboard.press('Shift+F2');
  await page.waitForSelector('[role="dialog"]');
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => document.querySelector('[role="dialog"]').outerHTML));
  console.log('focus', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200)));
  console.log('dialog box', JSON.stringify(await page.locator('[role="dialog"]').boundingBox()), 'cell', JSON.stringify(await L.cellBox(page, 'o-1', 'amount')));
  await page.screenshot({ path: `${L.SHOTS}/note-open${process.env.MAC === '1' ? '-mac' : ''}.png` });
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
