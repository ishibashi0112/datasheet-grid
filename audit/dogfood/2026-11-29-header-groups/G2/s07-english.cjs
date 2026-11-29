const { open } = require('./lib.cjs');
const { jpScan } = require('./jpscan.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  await jpScan(page, 'initial');
  // hover grip of H1 group
  const h1 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="h1"]').boundingBox();
  await page.mouse.move(h1.x + 100, h1.y + h1.height / 2);
  await page.waitForTimeout(300);
  const grip = page.locator('.ssg-col-group-cell[data-ssg-col-group="h1"] .ssg-col-group-grip');
  const gb = await grip.boundingBox();
  console.log('grip box', JSON.stringify(gb));
  if (gb) { await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await page.waitForTimeout(900); }
  console.log('tooltip:', await page.locator('.ssg-tooltip').allTextContents());
  await shot('07-grip-tooltip');
  await jpScan(page, 'grip hover');
  // hover toggle
  const tg = await page.locator('.ssg-col-group-cell[data-ssg-col-group="h1"] .ssg-col-group-toggle').boundingBox();
  await page.mouse.move(tg.x + tg.width / 2, tg.y + tg.height / 2); await page.waitForTimeout(900);
  console.log('tooltip:', await page.locator('.ssg-tooltip').allTextContents());
  await page.mouse.click(tg.x + tg.width / 2, tg.y + tg.height / 2); await page.waitForTimeout(400);
  await page.mouse.move(tg.x + tg.width / 2 + 1, tg.y + tg.height / 2); await page.waitForTimeout(900);
  console.log('after collapse tooltip:', await page.locator('.ssg-tooltip').allTextContents());
  console.log('h1 toggle label', await page.locator('.ssg-col-group-cell[data-ssg-col-group="h1"] .ssg-col-group-toggle').getAttribute('aria-label'));
  await shot('07-h1-collapsed');
  await jpScan(page, 'h1 collapsed');
  // open column menu on Owner
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(200);
  await owner.locator('button').last().click();
  await page.waitForTimeout(400);
  console.log('menu items:', (await page.locator('.ssg-menu-panel').allTextContents()).join(' | '));
  await shot('07-column-menu');
  await jpScan(page, 'column menu');
  // Choose columns
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click();
  await page.waitForTimeout(600);
  await shot('07-toolpanel-columns');
  await jpScan(page, 'tool panel columns');
  // hover a group row in tool panel
  console.log('panel text:', (await page.locator('[role="dialog"]').first().textContent()).slice(0, 600));
  // other tabs
  for (const tab of ['Filters', 'Sort']) {
    const t = page.locator('[role="dialog"] [role="tab"]', { hasText: tab });
    if (await t.count()) { await t.click(); await page.waitForTimeout(300); await jpScan(page, 'tool panel ' + tab); }
  }
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
