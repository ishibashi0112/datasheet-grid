const { launch, BASE, shot, cellOf, popoverInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  await cellOf(page, 'E00006', 'department').click();
  await page.keyboard.type('ops', { delay: 40 });
  await page.waitForTimeout(150);
  const bg1 = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-select-editor-popover')).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(400);
  const pi = await popoverInfo(page);
  const bg2 = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-select-editor-popover')).backgroundColor);
  console.log('html', await page.evaluate(() => document.documentElement.className), 'open', pi.open, 'bg light', bg1, 'bg dark', bg2);
  await page.screenshot({ path: shot('21-live-dark.png'), clip: { x: 300, y: 150, width: 600, height: 400 } });
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => console.log('LOG', l.type, l.text.slice(0, 300)));
})();
