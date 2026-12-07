const { open, cellCenter, rowHeaderCenter, waitLoaded, menuItems } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  for (const mode of ['names', 'standardOnly', 'customOnly', 'mixed']) {
    await page.selectOption('[data-testid="menu-mode"]', mode);
    for (const cr of [false, true]) {
      await page.setChecked('[data-testid="create-row"]', cr);
      await page.waitForTimeout(200);
      const c = await cellCenter(page, 3, 'name');
      await page.mouse.click(c.x, c.y, { button: 'right' });
      await page.waitForTimeout(200);
      const items = await menuItems(page);
      const params = await page.evaluate(() => window.__app.lastParams.current);
      console.log(`${mode} createRow=${cr}:`, JSON.stringify(items), ' defaultItems:', JSON.stringify(params?.defaultItems));
      await page.keyboard.press('Escape');
      const h = await rowHeaderCenter(page, 5);
      await page.mouse.click(h.x, h.y, { button: 'right' });
      await page.waitForTimeout(200);
      console.log(`   行番号:`, JSON.stringify(await menuItems(page)), ' defaultItems:', JSON.stringify((await page.evaluate(() => window.__app.lastParams.current))?.defaultItems));
      await page.keyboard.press('Escape');
    }
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
