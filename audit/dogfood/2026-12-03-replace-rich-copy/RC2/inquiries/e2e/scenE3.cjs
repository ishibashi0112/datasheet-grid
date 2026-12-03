const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page } = await L.open('/');
  // range -> Ctrl+H -> type -> check
  await (await L.cellLocator(page, 'INQ-00001', 'id')).click();
  await (await L.cellLocator(page, 'INQ-00014', 'customer')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.keyboard.type('K.K.');
  await L.waitCount(page);
  console.log('typed', await L.findState(page));
  await page.click(L.F.check);
  await page.waitForTimeout(400);
  console.log('checked after typing', await L.findState(page));
  // sort while scoped -> scope behaviour; replace all after sort
  await page.evaluate(() => window.__rc2.handle().applyState({ sort: [{ columnKey: 'customer', direction: 'asc' }] }));
  await page.waitForTimeout(600);
  console.log('after sort', await L.findState(page), 'overlays', await page.evaluate(() => document.querySelectorAll('.ssg-find-scope-overlay').length));
  await browser.close();
})();
