const { open, BASE, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const v = (page, key) => page.evaluate((key) => { const d = window.__grid.getExportData({ includeRowKeys: true }); return d.rows[d.rowKeys.indexOf(key)][3].value; }, key);
(async () => {
  const { browser, page } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/?page=6');
  await page.waitForTimeout(1500);
  const s = async (l) => { const st = await state(page); log(l, '| page', st.pageInfo.page + 1, 'active', JSON.stringify(st.active), '260=', await v(page, 'SKU-00260'), 'visible rows', st.rowKeysShown[0], '..', st.rowKeysShown[1]); };
  await clickCell(page, 'SKU-00260', 'qty'); await page.keyboard.type('22'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await s('edited on p6');
  // Scenario A: go to page 3, undo -> p6; go to page 31; redo
  await page.getByRole('button', { name: 'Page 1', exact: true }).click(); await page.waitForTimeout(200); await page.getByRole('button', { name: 'Page 3', exact: true }).click(); await page.waitForTimeout(200);
  await clickCell(page, 'SKU-00105', 'name');
  await s('on p3, active');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(250); await s('undo');
  await page.evaluate(() => window.__grid.setPage(30)); await page.waitForTimeout(200);
  await clickCell(page, await page.evaluate(() => window.__grid.getRowKey(1502)), 'name');
  await s('moved to p31');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(250); await s('redo');
  await browser.close();
})();
