const { open, cellCenter, waitLoaded, menuItems } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  let c = await cellCenter(page, 8, 'kana');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('ワタナベ');
  console.log('type 後: editing?', await page.evaluate(() => ({ ae: document.activeElement?.tagName + '.' + document.activeElement?.className, val: document.activeElement?.value })));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  console.log('Enter 後:', await page.evaluate(() => ({ ae: document.activeElement?.tagName + '.' + document.activeElement?.className, val: document.activeElement?.value, active: window.__app.gridRef.current.getActiveCell() })));
  c = await cellCenter(page, 8, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('右クリック:', JSON.stringify(await menuItems(page)), await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className));
  console.log(logs.join('\n'));
  await browser.close();
})();
