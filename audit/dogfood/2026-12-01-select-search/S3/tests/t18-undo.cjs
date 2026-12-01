const { launch, BASE, cellOf, rowOf, changeCount, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const pick = (r) => r && [r.department, r.managerId, r.managerName, r.office, r.officeCode, r.timezone, r.title].join(',');
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  await cellOf(page, 'E00021', 'department').click();
  await page.keyboard.type('legal', { delay: 30 });
  await page.keyboard.press('Tab');
  await page.keyboard.type('kato', { delay: 30 });
  await page.waitForTimeout(900);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  await page.keyboard.type('Advisor', { delay: 30 });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.type('lon', { delay: 30 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('after 4 edits', pick(await rowOf(page, 'E00021')), 'changes', await changeCount(page));
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(150);
    log('undo', i + 1, pick(await rowOf(page, 'E00021')));
  }
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Control+Shift+z');
    await page.waitForTimeout(150);
    log('redo', i + 1, pick(await rowOf(page, 'E00021')));
  }
  // Ctrl+Z inside the search input
  const c0 = await changeCount(page);
  await cellOf(page, 'E00022', 'department').click();
  await page.keyboard.type('sal', { delay: 30 });
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  const pi = await popoverInfo(page);
  log('Ctrl+Z in input: open', pi.open, 'input', JSON.stringify(pi.inputValue), 'grid changes+', (await changeCount(page)) - c0, 'row', pick(await rowOf(page, 'E00021')));
  await page.keyboard.press('Escape');
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
