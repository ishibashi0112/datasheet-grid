const { open, cell, row, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const marks = () => page.locator('.ssg-body-cell--unsaved').count();
  // local edit: r2 tags add Client -> ['client','billable','urgent']
  await (await cell(page, 2, 'tags')).click();
  await page.keyboard.press('Enter'); await page.keyboard.press('Home'); await page.keyboard.press('Space'); await page.keyboard.press('Enter');
  // local edit r3 approvedAt
  await (await cell(page, 3, 'approvedAt')).click();
  await page.keyboard.type('12/1 10:00'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('local', JSON.stringify((await row(page, 2)).tags), (await row(page, 3)).approvedAt, 'marks', await marks());
  // "another user" saves r2 tags with same content but different order, r3 approvedAt with a different value
  const other = { changes: [
    { id: 2, columnKeys: ['tags'], row: { ...(await row(page, 2)), tags: ['urgent', 'billable', 'client'] } },
    { id: 3, columnKeys: ['approvedAt'], row: { ...(await row(page, 3)), approvedAt: '2026-12-01T11:00' } },
  ] };
  const res = await page.request.post(BASE + '/api/expenses', { data: other });
  log('other user save', res.status());
  // our user saves another row -> router.refresh brings server rows
  await (await cell(page, 5, 'memo')).click();
  await page.keyboard.type('mine'); await page.keyboard.press('Enter');
  const ch = await page.evaluate(() => window.__grid.getChanges().rows.map((r) => r.rowKey));
  log('before save, unsaved rows', JSON.stringify(ch));
  // save only r5 by temporarily... (our Save sends all; that's realistic). Instead trigger router.refresh only via saving all.
  await page.locator('[data-testid="save"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Saved'));
  await page.waitForTimeout(1500);
  const db = await (await page.request.get(BASE + '/api/expenses')).json();
  log('db r2 tags', JSON.stringify(db[1].tags), 'r3', db[2].approvedAt);
  log('ui r2 tags', JSON.stringify((await row(page, 2)).tags), 'r3', (await row(page, 3)).approvedAt, 'marks', await marks());
  console.log(logs.join('\n'));
  await browser.close();
})();
