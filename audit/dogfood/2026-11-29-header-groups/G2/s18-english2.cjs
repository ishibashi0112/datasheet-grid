const { open } = require('./lib.cjs');
const { jpScan } = require('./jpscan.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  // right-click on a group header
  const q1 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="h1"]').boundingBox();
  await page.mouse.click(q1.x + 300, q1.y + 15, { button: 'right' });
  await page.waitForTimeout(400);
  console.log('after right-click group header: menus=', await page.locator('.ssg-menu-panel').count(), (await page.locator('.ssg-menu-panel').allTextContents()).join('|'));
  await shot('18-rightclick-group');
  await jpScan(page, 'right-click group');
  await page.keyboard.press('Escape');
  // filter popover on Variance (number) of Q1
  const hdr = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Variance' }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.waitForTimeout(200);
  await hdr.locator('button').first().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Filter…').click(); await page.waitForTimeout(600);
  await shot('18-filter-popover');
  await jpScan(page, 'number filter popover');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // textSet filter on Account
  const acc = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Account' });
  const ab = await acc.boundingBox();
  await page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2); await page.waitForTimeout(200);
  await acc.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Filter…').click(); await page.waitForTimeout(600);
  await jpScan(page, 'textSet filter popover');
  await shot('18-textset-popover');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // find
  await page.mouse.click(600, 330);
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300);
  await page.keyboard.type('Rent'); await page.waitForTimeout(600);
  await jpScan(page, 'find bar');
  await shot('18-find');
  await page.keyboard.press('Escape');
  // validation: type -5 in Q4 Budget (min 0)
  await g('grid.selectCell(1, 12)'); await page.waitForTimeout(200);
  await page.keyboard.type('-5'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const inv = page.locator('.ssg-body-cell--invalid, [aria-invalid="true"]').first();
  console.log('invalid count', await page.locator('.ssg-body-cell--invalid, [aria-invalid="true"]').count());
  if (await inv.count()) { const ib = await inv.boundingBox(); await page.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2); await page.waitForTimeout(900); console.log('tooltip', await page.locator('.ssg-tooltip').allTextContents()); }
  await jpScan(page, 'validation');
  // select range for aggregates
  await g('grid.selectRange({ start: { row: 1, col: 3 }, end: { row: 5, col: 8 } })'); await page.waitForTimeout(300);
  console.log('bottom bar', await page.locator('.ssg-root').evaluate((r) => r.querySelector('[class*="bottom"]')?.textContent));
  await jpScan(page, 'aggregates');
  // all-columns-hidden-by-filter: no matching rows
  await page.locator('input[placeholder="Filter all columns"]').fill('zzzz'); await page.waitForTimeout(700);
  await jpScan(page, 'no matching rows');
  await shot('18-no-match');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
