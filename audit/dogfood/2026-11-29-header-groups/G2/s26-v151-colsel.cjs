const { open } = require('./lib.cjs');
(async () => {
  const tag = process.argv[2];
  const { browser, page, logs, shot } = await open();
  // click "Owner" header text area (not the menu button) to select the column
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.click(ob.x + 20, ob.y + ob.height - 10);
  await page.waitForTimeout(300);
  await page.mouse.move(700, 800);
  await page.screenshot({ path: `shots/26-colsel-${tag}.png`, clip: { x: 300, y: 120, width: 500, height: 200 } });
  console.log(tag, JSON.stringify(await page.evaluate(() => window.__grid.getSelection())));
  await browser.close();
})();
