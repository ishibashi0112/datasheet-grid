const { launch, BASE, shot, cellOf, popoverInfo, probe } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  await fetch(BASE + '/api/employees?reset=1');
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.locator('[data-testid=slow-toggle]').check();
  for (let i = 0; i < 6; i += 1) {
    await cellOf(page, 'E000' + (30 + i), 'managerId').dblclick();
    await page.waitForTimeout(150);
    const st = (await popoverInfo(page)).status;
    if (i % 2 === 0) {
      // type to trigger a second request too
      await page.keyboard.type('ta', { delay: 30 });
      await page.waitForTimeout(250);
    }
    await page.locator(i % 3 === 2 ? '[data-testid=nav-home]' : '[data-testid=nav-about]').click();
    await page.waitForTimeout(i % 2 ? 50 : 400);
    log('iter', i, 'status before nav', JSON.stringify(st), 'popover after nav', (await popoverInfo(page)).open, 'url', page.url());
    await page.locator('[data-testid=nav-employees]').click();
    await page.waitForSelector('.ssg-body-cell', { timeout: 30000 });
    await page.waitForTimeout(300);
    // after navigating back, the slow checkbox state resets visually but apiSettings stays (module var)
  }
  // back/forward with history while loading
  await cellOf(page, 'E00040', 'managerId').dblclick();
  await page.waitForTimeout(100);
  await page.goBack();
  await page.waitForTimeout(300);
  await page.goForward();
  await page.waitForSelector('.ssg-body-cell', { timeout: 30000 });
  await page.waitForTimeout(2500);
  log('probe', JSON.stringify(await probe(page)).slice(0, 600));
  const stats = await (await fetch(BASE + '/api/employees?stats=1')).json();
  log('server stats', JSON.stringify(stats));
  log('popover open at end', (await popoverInfo(page)).open, 'leftover popovers', await page.evaluate(() => document.querySelectorAll('.ssg-select-editor-popover').length));
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 500)));
})();
