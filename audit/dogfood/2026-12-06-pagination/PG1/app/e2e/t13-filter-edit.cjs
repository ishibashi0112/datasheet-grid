const { open, waitLoaded, pageInfo, visibleCell, SHOTS } = require('./lib.cjs');
const S = (page) => page.evaluate(() => ({ pi: JSON.stringify(window.__pg1.grid.current.getPageInfo()), sel: JSON.stringify(window.__pg1.grid.current.getSelection()?.range?.start), pc: window.__pg1.log.pageChanges.length, url: location.search }));
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=4&size=50');
  await waitLoaded(page);
  // 列フィルター: 担当の列メニュー → フィルター
  const hb = await page.locator('[role="columnheader"][data-ssg-col-key="staff"]').boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.waitForTimeout(200);
  const btn = await page.locator('[role="columnheader"][data-ssg-col-key="staff"] .ssg-icon-btn').boundingBox();
  console.log('btn', JSON.stringify(btn), JSON.stringify(hb));
  await page.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')].map((e) => e.textContent.trim()));
  console.log('menu', JSON.stringify(items));
  await page.getByRole('menuitem', { name: /フィルター/ }).first().click();
  await page.waitForTimeout(400);
  const pop = await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.slice(0, 300));
  console.log('popover', JSON.stringify(pop));
  // 「青木」だけを外す
  await page.getByRole('checkbox', { name: '青木' }).click();
  await page.waitForTimeout(100);
  const apply = page.getByRole('button', { name: /適用|OK/ });
  if (await apply.count()) await apply.first().click();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  console.log('after column filter', JSON.stringify(await S(page)));
  // 2 ページ目へ → 並べ替え(数量 昇順)
  await page.evaluate(() => window.__pg1.grid.current.setPage(2));
  await page.evaluate(() => window.__pg1.grid.current.applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(300);
  console.log('after clear filter by applyState', JSON.stringify(await S(page)));
  await page.evaluate(() => window.__pg1.grid.current.setPage(2));
  await page.evaluate(() => window.__pg1.grid.current.applyState({ sort: [{ columnKey: 'qty', direction: 'asc' }] }));
  await page.waitForTimeout(300);
  console.log('after sort', JSON.stringify(await S(page)));
  await page.evaluate(() => window.__pg1.grid.current.setPage(2));
  await page.waitForTimeout(300);
  // 3 ページ目の行の数量を 9999 にする → 行は最後のページへ移る
  const firstKey = await page.evaluate(() => window.__pg1.grid.current.getRowKey(100 + 3));
  const b = await visibleCell(page, firstKey, 'qty');
  await page.mouse.click(b.x, b.y);
  const pcBefore = (await S(page)).pc;
  await page.keyboard.type('9999');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('edited', firstKey, 'pageChanges +', (await S(page)).pc - pcBefore, JSON.stringify(await S(page)), 'row index now', await page.evaluate((k) => window.__pg1.grid.current.getViewRowIndex(k), firstKey));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  console.log('undo', JSON.stringify(await S(page)), 'row index now', await page.evaluate((k) => window.__pg1.grid.current.getViewRowIndex(k), firstKey));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(400);
  console.log('redo', JSON.stringify(await S(page)), 'row index now', await page.evaluate((k) => window.__pg1.grid.current.getViewRowIndex(k), firstKey));
  await page.screenshot({ path: SHOTS + '21-redo-moved-row.png' });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
