const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?keep=1' });
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await page.getByRole('tab', { name: '仕入先' }).click(); await page.waitForTimeout(300);
  await page.locator('[data-testid=modal-keep]').click(); await page.waitForTimeout(300);
  console.log('grid in DOM while hidden', await page.locator('.ssg-body-cell').count(), 'changes', (await L.changes(page)).rowCount);
  await page.getByRole('tab', { name: '商品' }).click(); await page.waitForTimeout(500);
  await L.checkMarks(page, 'back (keepMounted)');
  await L.typeInto(page, 'P-00003', 'stock', '2');
  await L.checkMarks(page, 'edit after back');
  await L.shot(page, '26-keepmounted');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
  await browser.close();
})();
