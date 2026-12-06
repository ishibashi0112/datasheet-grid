const { open, shot, BASE, interesting, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/?page=7&warehouse=tokyo');
  await page.waitForTimeout(1500);
  log('start', JSON.stringify(await state(page)));
  const k = await page.evaluate(() => window.__grid.getRowKey(window.__grid.getPageInfo().firstRow + 3));
  await clickCell(page, k, 'qty');
  await page.keyboard.type('5');
  await page.keyboard.press('Tab');
  await page.keyboard.type('999');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('edited', k, await page.getByTestId('save').textContent());
  // fail
  await page.evaluate(() => { window.__simFail = '1'; });
  await page.getByTestId('save').click();
  await page.waitForTimeout(1200);
  log('fail ->', await page.getByTestId('error').textContent().catch(() => '(none)'), await page.getByTestId('save').textContent(), JSON.stringify((await state(page)).pageInfo));
  // success
  await page.evaluate(() => { window.__simFail = '0'; });
  await page.getByTestId('save').click();
  // sample loading during refresh
  const samples = [];
  for (let i = 0; i < 20; i++) { samples.push(await page.evaluate(() => document.querySelector('.ssg-root').classList.contains('ssg-root--loading') ? 'L' : '.')); await page.waitForTimeout(100); }
  log('loading timeline', samples.join(''));
  await page.waitForTimeout(800);
  log('after save', await page.getByTestId('message').textContent().catch(() => '-'), await page.getByTestId('save').textContent(), JSON.stringify(await state(page)));
  const srv = (await (await page.request.get(BASE + '/api/debug')).json()).saves;
  log('server got', JSON.stringify(srv.map((s) => s.changes)));
  log('updatedAt now', await page.evaluate((k) => { const d = window.__grid.getExportData({ includeRowKeys: true }); const i = d.rowKeys.indexOf(k); return d.rows[i].map((c) => c.value).join(' | '); }, k));
  log('pageChanges', JSON.stringify(await page.evaluate(() => window.__log.pageChanges)));
  log(interesting(logs).join('\n'));
  await browser.close();
})();
