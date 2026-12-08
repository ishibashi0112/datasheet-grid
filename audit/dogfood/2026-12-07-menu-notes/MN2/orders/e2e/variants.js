const { launch, gotoGrid, cellBox, menuItems, SHOTS } = require('./lib');
(async () => {
  for (const v of ['/v/none', '/v/menu', '/v/standard', '/v/notes', '/orders']) {
    const { browser, page, logs } = await launch();
    await gotoGrid(page, v);
    const b = await cellBox(page, 'o-1', 'customer');
    await page.mouse.click(b.x + 20, b.y + 10);
    await page.mouse.click(b.x + 20, b.y + 10, { button: 'right' });
    await page.waitForTimeout(300);
    const items = await menuItems(page);
    const menuCount = await page.locator('[role="menu"]').count();
    await page.keyboard.press('Escape');
    await page.mouse.click(b.x + 20, b.y + 10);
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(500);
    const dialog = await page.locator('[role="dialog"]').count();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+F10');
    await page.waitForTimeout(300);
    const items2 = await menuItems(page);
    await page.screenshot({ path: `${SHOTS}/variant-${v.replace(/\//g, '_')}.png` });
    await page.keyboard.press('Escape');
    // handle.openCellNote
    const opened = await page.evaluate(() => window.__mn2.handle().openCellNote(0, 2));
    await page.waitForTimeout(300);
    const dialog2 = await page.locator('[role="dialog"]').count();
    console.log(`\n===== ${v}: menus=${menuCount} dialog(Shift+F2)=${dialog} openCellNote=${opened} dialog=${dialog2}`);
    console.log('right-click items:', JSON.stringify(items));
    console.log('Shift+F10 items:', JSON.stringify(items2));
    console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
    await browser.close();
  }
})();
