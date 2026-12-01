const { launch, BASE, shot, cellOf, rowOf, changeCount, popoverInfo, probe } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const activeCell = (page) => page.evaluate(() => {
  const a = document.querySelector('.ssg-body-cell[aria-selected="true"]');
  return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null;
});
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  // 1. keyboard row entry, human speed
  const c0 = await changeCount(page);
  const t0 = Date.now();
  await cellOf(page, 'E00010', 'department').click();
  await page.keyboard.type('fin', { delay: 80 });
  await page.keyboard.press('Tab');
  log('after dept Tab active', await activeCell(page));
  await page.keyboard.type('kato', { delay: 80 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(50);
  log('after manager Tab active', await activeCell(page), 'popover', JSON.stringify((await popoverInfo(page)).status));
  await page.keyboard.type('Lead', { delay: 80 });
  await page.keyboard.press('Tab');
  log('after title Tab active', await activeCell(page));
  await page.keyboard.type('o', { delay: 80 });
  await page.waitForTimeout(100);
  log('office after typing o', JSON.stringify(await popoverInfo(page)).slice(0, 200));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const r = await rowOf(page, 'E00010');
  log('row E00010', r.department, r.managerId, r.managerName, r.title, r.office, r.officeCode, r.timezone, 'changes', (await changeCount(page)) - c0, 'ms', Date.now() - t0);
  log('active at end', await activeCell(page));

  // 2. fast typing: delay 0 across two rows with Enter (editorEnterMove down)
  await page.evaluate(() => { globalThis.__s3probe.loadCalls = []; });
  await cellOf(page, 'E00012', 'managerId').click();
  await page.keyboard.type('yamada', { delay: 0 });
  await page.keyboard.press('Enter');
  await page.keyboard.type('ogawa', { delay: 0 });
  await page.keyboard.press('Enter');
  await page.keyboard.type('mori', { delay: 0 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2000);
  for (const id of ['E00012', 'E00013', 'E00014']) {
    const x = await rowOf(page, id);
    log('fast', id, x.managerId, x.managerName);
  }
  log('fast loadCalls', JSON.stringify((await probe(page)).loadCalls.map((c) => c.query + '@' + c.rowKey)));
  log('active at end', await activeCell(page));

  // 3. Delete on manager cell -> name stays?
  await cellOf(page, 'E00015', 'managerId').click();
  const before = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00015"] [data-ssg-col-key="managerId"]').textContent);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  const r15 = await rowOf(page, 'E00015');
  const after = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00015"] [data-ssg-col-key="managerId"]').textContent);
  log('Delete manager: before', before, 'after display', after, 'row', r15.managerId, r15.managerName);

  // 4. paste an ID into manager cell
  await page.evaluate(() => navigator.clipboard.writeText('E00100'));
  await cellOf(page, 'E00016', 'managerId').click();
  const b16 = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00016"] [data-ssg-col-key="managerId"]').textContent);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  const r16 = await rowOf(page, 'E00016');
  const a16 = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00016"] [data-ssg-col-key="managerId"]').textContent);
  log('Paste E00100 into manager: before', b16, 'after display', a16, 'row', r16.managerId, r16.managerName);
  // copy manager cell
  await cellOf(page, 'E00017', 'managerId').click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  log('copied manager cell ->', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await cellOf(page, 'E00017', 'department').click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  log('copied department cell ->', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // paste label into department
  await page.evaluate(() => navigator.clipboard.writeText('Sales / West'));
  await cellOf(page, 'E00018', 'department').click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  log('paste label into dept ->', JSON.stringify((await rowOf(page, 'E00018')).department));
  // office: paste "LON" -> fillRow not called -> officeCode stale
  await page.evaluate(() => navigator.clipboard.writeText('LON'));
  await cellOf(page, 'E00019', 'office').click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  const r19 = await rowOf(page, 'E00019');
  log('paste LON into office ->', r19.office, r19.officeCode, r19.timezone);
  await page.screenshot({ path: shot('10-after-paste.png') });
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 500)));
})();
