const { launch, BASE, shot, cellOf, rowOf, changeCount, popoverInfo, probe } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees?autorefresh=1');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(3000);
  const v0 = await page.evaluate(() => window.__s3colsVersion);
  log('cols version after 3s', v0);
  // department editor open across refreshes
  await cellOf(page, 'E00006', 'department').click();
  await page.keyboard.type('sal', { delay: 60 });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const a = await popoverInfo(page);
  log('before refresh hl', JSON.stringify(a.options.filter((o) => o.hl).map((o) => o.text)), 'input', a.inputValue);
  await page.waitForTimeout(4500);
  const b = await popoverInfo(page);
  log('after refreshes: cols version', await page.evaluate(() => window.__s3colsVersion), 'open', b.open, 'input', b.inputValue, 'hl', JSON.stringify(b.options.filter((o) => o.hl).map((o) => o.text)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('committed', (await rowOf(page, 'E00006'))?.department);
  // manager editor open (loadOptions) across refreshes
  await page.evaluate(() => { globalThis.__s3probe = { loadCalls: [], aborts: 0, fillRowCalls: [] }; });
  await cellOf(page, 'E00007', 'managerId').click();
  await page.keyboard.type('kato', { delay: 60 });
  await page.waitForTimeout(1000);
  await page.keyboard.press('ArrowDown');
  const c = await popoverInfo(page);
  log('manager before', c.inputValue, JSON.stringify(c.options.filter((o) => o.hl).map((o) => o.text)));
  await page.waitForTimeout(4500);
  const d = await popoverInfo(page);
  log('manager after refreshes', d.open, d.inputValue, JSON.stringify(d.options.filter((o) => o.hl).map((o) => o.text)), JSON.stringify(d.status), 'calls', JSON.stringify((await probe(page)).loadCalls.map((x) => x.query)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('manager committed', (await rowOf(page, 'E00007'))?.managerName);
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
