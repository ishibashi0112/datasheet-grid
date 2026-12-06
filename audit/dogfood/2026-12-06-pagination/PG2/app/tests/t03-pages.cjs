const { open, shot, BASE, interesting, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/');
  await page.waitForSelector('.ssg-pager');
  await page.waitForTimeout(1500);
  log('initial', JSON.stringify(await state(page)));

  // click a cell on page 1 (row 10, qty) then go next
  await clickCell(page, 'SKU-00010', 'qty');
  log('active p1', JSON.stringify(await state(page)));
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(400);
  log('after next', JSON.stringify(await state(page)));
  log('focused', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));

  await page.getByRole('button', { name: 'Page 40' }).click();
  await page.waitForTimeout(400);
  log('page 40', JSON.stringify(await state(page)));
  log('next disabled', await page.getByRole('button', { name: 'Next page' }).isDisabled());

  // rows per page -> 100
  await page.getByLabel('Rows per page').selectOption('100');
  await page.waitForTimeout(400);
  log('size 100', JSON.stringify(await state(page)));

  // go back to page 1 via button
  await page.getByRole('button', { name: 'Page 1', exact: true }).click();
  await page.waitForTimeout(300);
  log('page 1', JSON.stringify(await state(page)));
  log('pageChanges', JSON.stringify(await page.evaluate(() => window.__log.pageChanges)));
  log('stateChanges', JSON.stringify(await page.evaluate(() => window.__log.stateChanges.map((s) => ({ page: s.page, pageSize: s.pageSize })))));
  await shot(page, 'pages-size100.png');
  log('--- console ---');
  log(interesting(logs).join('\n'));
  await browser.close();
})();
