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
  // 3. Delete on manager cell -> name stays?
  await cellOf(page, 'E00021', 'managerId').click();
  const before = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00021"] [data-ssg-col-key="managerId"]').textContent);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  const r15 = await rowOf(page, 'E00021');
  const after = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00021"] [data-ssg-col-key="managerId"]').textContent);
  log('Delete manager: before', before, 'after display', after, 'row', r15.managerId, r15.managerName);

  // 4. paste an ID into manager cell
  await page.evaluate(() => navigator.clipboard.writeText('E00100'));
  await cellOf(page, 'E00022', 'managerId').click();
  const b16 = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00022"] [data-ssg-col-key="managerId"]').textContent);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  const r16 = await rowOf(page, 'E00022');
  const a16 = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="E00022"] [data-ssg-col-key="managerId"]').textContent);
  log('Paste E00100 into manager: before', b16, 'after display', a16, 'row', r16.managerId, r16.managerName);
  // copy manager cell
  await cellOf(page, 'E00023', 'managerId').click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  log('copied manager cell ->', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await cellOf(page, 'E00023', 'department').click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  log('copied department cell ->', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // paste label into department
  await page.evaluate(() => navigator.clipboard.writeText('Sales / West'));
  await cellOf(page, 'E00024', 'department').click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  log('paste label into dept ->', JSON.stringify((await rowOf(page, 'E00024')).department));
  // office: paste "LON" -> fillRow not called -> officeCode stale
  await page.evaluate(() => navigator.clipboard.writeText('LON'));
  await cellOf(page, 'E00025', 'office').click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  const r19 = await rowOf(page, 'E00025');
  log('paste LON into office ->', r19.office, r19.officeCode, r19.timezone);
  await page.screenshot({ path: shot('10-after-paste.png'), clip: { x: 0, y: 150, width: 1400, height: 500 } });
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 500)));
})();
